import { randomUUID } from 'node:crypto'
import type { Pool } from 'pg'
import type { Cv, CvVersion, TargetRole } from './profile.ts'
import type { NewCv, ProfileRepository } from './repository.ts'

type CvRow = { id: string; name: string; current_version_id: string }
type VersionRow = { id: string; cv_id: string; file_name: string; note: string; saved_at: string }
type RoleRow = { id: string; name: string }
type LinkRow = { cv_id: string; role_id: string; is_default: boolean }

export class PostgresProfileRepository implements ProfileRepository {
  constructor(private readonly pool: Pool) {}

  async read(): Promise<{ cvs: Cv[]; targetRoles: TargetRole[] }> {
    const cvRows = (
      await this.pool.query<CvRow>('SELECT id, name, current_version_id FROM cvs WHERE NOT archived ORDER BY seq')
    ).rows
    const cvIds = cvRows.map((cv) => cv.id)
    const versionRows = (
      await this.pool.query<VersionRow>(
        `SELECT id, cv_id, file_name, note, saved_at FROM cv_versions
         WHERE cv_id = ANY($1) ORDER BY seq`,
        [cvIds],
      )
    ).rows
    const roleRows = (await this.pool.query<RoleRow>('SELECT id, name FROM target_roles ORDER BY seq')).rows
    const linkRows = (
      await this.pool.query<LinkRow>(
        'SELECT cv_id, role_id, is_default FROM cv_target_roles WHERE cv_id = ANY($1) ORDER BY seq',
        [cvIds],
      )
    ).rows

    const cvs: Cv[] = cvRows.map((cv) => ({
      id: cv.id,
      name: cv.name,
      currentVersionId: cv.current_version_id,
      versions: versionRows.filter((v) => v.cv_id === cv.id).map(toVersion),
      roleIds: linkRows.filter((link) => link.cv_id === cv.id).map((link) => link.role_id),
    }))

    // A role can exist with no CV yet: it then has no Default CV (defaultCvId is null).
    const targetRoles: TargetRole[] = roleRows.map((role) => {
      const links = linkRows.filter((link) => link.role_id === role.id)
      return {
        id: role.id,
        name: role.name,
        cvIds: links.map((link) => link.cv_id),
        defaultCvId: links.find((link) => link.is_default)?.cv_id ?? null,
      }
    })
    return { cvs, targetRoles }
  }

  async countCvs(): Promise<number> {
    const result = await this.pool.query<{ count: number }>('SELECT count(*)::int AS count FROM cvs WHERE NOT archived')
    return Number(result.rows[0]?.count ?? 0)
  }

  async addCv(cv: NewCv): Promise<void> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query('INSERT INTO cvs (id, name) VALUES ($1, $2)', [cv.cvId, cv.name])
      await client.query('INSERT INTO cv_versions (id, cv_id, file_name, note) VALUES ($1, $2, $3, $4)', [
        cv.versionId,
        cv.cvId,
        cv.fileName,
        cv.note,
      ])
      await client.query('UPDATE cvs SET current_version_id = $1 WHERE id = $2', [cv.versionId, cv.cvId])

      for (const roleName of cv.roleNames) {
        const found = await client.query<{ id: string }>('SELECT id FROM target_roles WHERE lower(name) = lower($1)', [
          roleName,
        ])
        let roleId = found.rows[0]?.id
        if (!roleId) {
          roleId = randomUUID()
          await client.query('INSERT INTO target_roles (id, name) VALUES ($1, $2)', [roleId, roleName])
        }
        // The newest CV of a role is its Default CV.
        await client.query('UPDATE cv_target_roles SET is_default = false WHERE role_id = $1 AND is_default', [roleId])
        await client.query('INSERT INTO cv_target_roles (cv_id, role_id, is_default) VALUES ($1, $2, true)', [
          cv.cvId,
          roleId,
        ])
      }
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async addVersion(cvId: string, version: { id: string; fileName: string; note: string }): Promise<boolean> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const cv = await client.query('SELECT 1 FROM cvs WHERE id = $1 FOR UPDATE', [cvId])
      if (cv.rowCount === 0) {
        await client.query('ROLLBACK')
        return false
      }
      await client.query('INSERT INTO cv_versions (id, cv_id, file_name, note) VALUES ($1, $2, $3, $4)', [
        version.id,
        cvId,
        version.fileName,
        version.note,
      ])
      await client.query('UPDATE cvs SET current_version_id = $1 WHERE id = $2', [version.id, cvId])
      await client.query('COMMIT')
      return true
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async renameCv(cvId: string, name: string): Promise<boolean> {
    const result = await this.pool.query('UPDATE cvs SET name = $2 WHERE id = $1', [cvId, name])
    return result.rowCount === 1
  }

  async deleteCv(cvId: string): Promise<string[] | null> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const versions = await client.query<{ id: string }>('SELECT id FROM cv_versions WHERE cv_id = $1', [cvId])
      const wasDefaultOf = await client.query<{ role_id: string }>(
        'SELECT role_id FROM cv_target_roles WHERE cv_id = $1 AND is_default',
        [cvId],
      )
      // Versions and role links go with the CV (ON DELETE CASCADE).
      const deleted = await client.query('DELETE FROM cvs WHERE id = $1', [cvId])
      if (deleted.rowCount === 0) {
        await client.query('ROLLBACK')
        return null
      }
      // Every role keeps exactly one Default CV while it has any CV: the newest one takes over.
      for (const { role_id: roleId } of wasDefaultOf.rows) {
        await client.query(
          `UPDATE cv_target_roles SET is_default = true
           WHERE role_id = $1 AND cv_id = (
             SELECT cv_id FROM cv_target_roles WHERE role_id = $1 ORDER BY seq DESC LIMIT 1
           )`,
          [roleId],
        )
      }
      await client.query('COMMIT')
      return versions.rows.map((row) => row.id)
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async setDefault(roleId: string, cvId: string): Promise<boolean> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const link = await client.query('SELECT 1 FROM cv_target_roles WHERE role_id = $1 AND cv_id = $2', [roleId, cvId])
      if (link.rowCount === 0) {
        await client.query('ROLLBACK')
        return false
      }
      await client.query('UPDATE cv_target_roles SET is_default = false WHERE role_id = $1 AND is_default', [roleId])
      await client.query('UPDATE cv_target_roles SET is_default = true WHERE role_id = $1 AND cv_id = $2', [roleId, cvId])
      await client.query('COMMIT')
      return true
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async addRole(id: string, name: string): Promise<boolean> {
    // The unique index on lower(name) is the real guard; ON CONFLICT makes a twin a no-op.
    const result = await this.pool.query('INSERT INTO target_roles (id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
      id,
      name,
    ])
    return result.rowCount === 1
  }

  async renameRole(roleId: string, name: string): Promise<'renamed' | 'not-found' | 'taken'> {
    try {
      const result = await this.pool.query('UPDATE target_roles SET name = $2 WHERE id = $1', [roleId, name])
      return result.rowCount === 1 ? 'renamed' : 'not-found'
    } catch (error) {
      // 23505 = unique violation: the lower(name) index says another role has this name.
      if ((error as { code?: string }).code === '23505') return 'taken'
      throw error
    }
  }

  async deleteRole(roleId: string): Promise<boolean> {
    // cv_target_roles rows go with the role (ON DELETE CASCADE); the CVs are untouched.
    const result = await this.pool.query('DELETE FROM target_roles WHERE id = $1', [roleId])
    return result.rowCount === 1
  }

  async readNotOnMyCv(): Promise<string> {
    const result = await this.pool.query<{ not_on_my_cv: string }>('SELECT not_on_my_cv FROM profile_notes')
    return result.rows[0]?.not_on_my_cv ?? ''
  }

  async saveNotOnMyCv(text: string): Promise<void> {
    await this.pool.query(
      `INSERT INTO profile_notes (id, not_on_my_cv) VALUES (true, $1)
       ON CONFLICT (id) DO UPDATE SET not_on_my_cv = EXCLUDED.not_on_my_cv`,
      [text],
    )
  }

  async findVersion(versionId: string): Promise<{ id: string; fileName: string } | null> {
    const result = await this.pool.query<{ id: string; file_name: string }>(
      'SELECT id, file_name FROM cv_versions WHERE id = $1',
      [versionId],
    )
    const row = result.rows[0]
    return row ? { id: row.id, fileName: row.file_name } : null
  }
}

function toVersion(row: VersionRow): CvVersion {
  return { id: row.id, fileName: row.file_name, note: row.note, savedAt: row.saved_at }
}
