import type { Cv, TargetRole } from './profile.ts'

export type NewCv = {
  cvId: string
  versionId: string
  name: string
  fileName: string
  note: string
  /** Already trimmed and without duplicates. Roles that do not exist yet are created. */
  roleNames: string[]
}

export interface ProfileRepository {
  /** Active CVs and every Target Role, including roles that have no CV yet. */
  read(): Promise<{ cvs: Cv[]; targetRoles: TargetRole[] }>
  countCvs(): Promise<number>
  /**
   * Saves the CV, its first version, and its roles in one step. For every role it joins,
   * the new CV becomes that role's Default CV.
   */
  addCv(cv: NewCv): Promise<void>
  /**
   * Saves a new version of an existing CV and makes it the current one. Its earlier versions,
   * name and roles stay. Returns false when there is no such CV.
   */
  addVersion(cvId: string, version: { id: string; fileName: string; note: string }): Promise<boolean>
  /** Returns false when the CV is not on the role. Only that one role changes. */
  setDefault(roleId: string, cvId: string): Promise<boolean>
  /** Changes only the CV's name. Returns false when there is no such CV. */
  renameCv(cvId: string, name: string): Promise<boolean>
  /**
   * Removes the CV with its versions and its links to roles; the roles stay. A role that had this CV
   * as its Default CV hands the default to its newest remaining CV (or has none). Returns the ids of
   * the removed versions, so their PDFs can be removed too, or null when there is no such CV.
   */
  deleteCv(cvId: string): Promise<string[] | null>
  /** Returns false when a role with this name (any case) already exists. */
  addRole(id: string, name: string): Promise<boolean>
  /**
   * Changes only the role's name; its CVs and Default CV stay. 'taken' means another role already has
   * that name (any case); a role may change the case of its own name.
   */
  renameRole(roleId: string, name: string): Promise<'renamed' | 'not-found' | 'taken'>
  /** Removes the role and its links to CVs. No CV is deleted. Returns false when there is no such role. */
  deleteRole(roleId: string): Promise<boolean>
  /** The "Not on my CV" text, or '' when none was saved. */
  readNotOnMyCv(): Promise<string>
  /** Replaces the text. Nothing else in the Profile changes. */
  saveNotOnMyCv(text: string): Promise<void>
  findVersion(versionId: string): Promise<{ id: string; fileName: string } | null>
}
