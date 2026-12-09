# job-pilot

A personal, single-user job-search assistant: it finds relevant job postings, helps tailor applications, and tracks them in one place.

## Language

**Job**:
A single job posting from an employer, either found on a **Job Source** or added by the user as a **Manual Job**.
_Avoid_: Vacancy, listing, opening, posting

**Job Source**:
A site **Jobs** are fetched from, such as LinkedIn, Indeed, or jobs-in.nl.
_Avoid_: Feed, provider, board

**Manual Job**:
A **Job** the user adds themselves by pasting a link to the posting, or the posting's text when the link can't be read.
_Avoid_: Custom job, imported job

**Target Role**:
A kind of role the user is looking for. The user keeps this list and can add, rename, or remove entries; nothing is built in, the list is whatever the user has added. A **Target Role** can be added on its own, before it has any **CV**; it then has no **Default CV** until a **CV** is assigned to it.
_Avoid_: Job type, category

**Profile**:
The user's background: one or more **CVs**, plus one shared free-text "Not on my CV" box for anything the CVs leave out. It is the only source of facts for a **Match Score** or **Cover Letter**; location, seniority, language, and **Target Role** are **Filters** instead. Until the first **CV** is saved there is no **Profile**.
_Avoid_: Resume data, user info, preferences

**CV**:
A named document inside the **Profile**, written for a kind of role (for example "Frontend CV"). It can be assigned to several **Target Roles**, or to none, and a **Target Role** can have several **CVs**. Deleting a **CV** archives it: it leaves the lists and pickers, but past **Cover Letters** and **Applications** still point at it.
_Avoid_: Resume, document, template

**Default CV**:
The **CV** a **Target Role** uses unless the user picks another one. A **Target Role** that has at least one **CV** has exactly one; a **Target Role** with no **CV** has none. The last **CV** added to a **Target Role** becomes its **Default CV**; if the **Default CV** is archived, deleted or taken off the **Target Role**, the newest remaining **CV** takes over. A **CV** can be the **Default CV** of one **Target Role** and not of another.
_Avoid_: Primary CV, main CV, active CV

**CV Version**:
One saved, unchangeable state of a **CV**: an uploaded PDF and an optional one-line note. Every new upload makes a new **CV Version**, and the newest is the current one. A **Cover Letter** or **Application** points at the exact **CV Version** it used.
_Avoid_: Revision, draft, snapshot

**Preview**:
Seeing the PDF of a **CV Version** on screen. Nothing more than that.
_Avoid_: Render, view

**Filter**:
A hard rule a **Job** must pass to be shown, such as location, seniority, language, or **Target Role**.
_Avoid_: Criteria, rule

**Match Score**:
An LLM-produced rating of how well a **Job** fits the **Profile**, always paired with a short **Match Reason**.
_Avoid_: Relevance, rating, fit

**Match Reason**:
The short explanation behind a **Match Score**: why the **Job** fits and what the user would be missing.
_Avoid_: Explanation, rationale

**Application**:
The user's pursuit of one specific **Job**, from saving it to the final outcome.
_Avoid_: Submission, candidacy

**Tracker**:
The overview of all **Applications** and where each one stands.
_Avoid_: Pipeline, board, kanban

**Cover Letter**:
A letter written for one specific **Job**, tailored to the user's background.
_Avoid_: Motivation letter
