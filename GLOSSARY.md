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

**Job Page**:
The screen for one **Job**: its posting, and what the user can do with it next, before and after applying. What it shows depends on whether the **Job** has been marked **Applied**.
_Avoid_: Job details, Job detail view

**Applied**:
The user's own record that they really sent their application for a **Job** to the employer, which happens outside the app. Only the user can say it, by marking the **Job** as applied; a **Job** the user has not marked is not applied, however long it has been in the app.
_Avoid_: Submitted, Sent, Done

**Target Role**:
A kind of role the user is looking for. The user keeps this list and can add, rename, or remove entries; nothing is built in, the list is whatever the user has added. A **Target Role** can be added on its own, before it has any **CV**; it then has no **Default CV** until a **CV** is assigned to it.
_Avoid_: Job type, category

**Profile**:
The user's background: one or more **CVs**, plus one shared free-text "Not on my CV" box for anything the CVs leave out. It is the only source of facts for a **Match Score**, and the source of facts for a **Cover Letter** apart from what the user says in the **Job Chat**; location, seniority, language, and **Target Role** are **Filters** instead. Until the first **CV** is saved there is no **Profile**.
_Avoid_: Resume data, user info, preferences

**CV**:
A named document inside the **Profile**, written for a kind of role (for example "Frontend CV"). It can be assigned to several **Target Roles**, or to none, and a **Target Role** can have several **CVs**. Deleting a **CV** archives it: it leaves the lists and pickers, but past **Cover Letters** and **Applications** still point at it.
_Avoid_: Resume, document, template

**Default CV**:
The **CV** a **Target Role** uses unless the user picks another one. A **Target Role** that has at least one **CV** has exactly one; a **Target Role** with no **CV** has none. The last **CV** added to a **Target Role** becomes its **Default CV**; if the **Default CV** is archived, deleted or taken off the **Target Role**, the newest remaining **CV** takes over. A **CV** can be the **Default CV** of one **Target Role** and not of another.
_Avoid_: Primary CV, main CV, active CV

**CV Version**:
One saved, unchangeable state of a **CV**: an uploaded PDF and an optional one-line note. Every new upload makes a new **CV Version**, and the newest is the current one. A **Cover Letter** or **Application** points at the exact **CV Version** it used. A CV tweaked for one **Job** is uploaded as a new **CV Version**, from the **Profile** or from that **Job**'s page; a newer upload never changes which version an earlier **Job** used.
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
The user's pursuit of one specific **Job**, from the moment the user marks it **Applied** to the final outcome. A **Job** the user has not marked has no **Application**. It records the date the user applied and the **CV Version** and **Cover Letter** they used, if any.
_Avoid_: Submission, candidacy, Saved Job

**Tracker**:
The overview of all **Applications** and where each one stands.
_Avoid_: Pipeline, board, kanban

**Cover Letter**:
A letter written for one specific **Job**, tailored to the user's background. It is the letter in the **Job Chat** that the user last chose as the **Cover Letter**: one the AI wrote, or one the user wrote elsewhere and pasted in. Only letters can be chosen, never ordinary answers. So a **Job** has one current **Cover Letter** and the earlier ones stay in the chat. Marking the **Job** **Applied** gives the **Application** a copy of it as it stood.
_Avoid_: Motivation letter

**Job Chat**:
The conversation with the AI on one **Job**'s page. The AI knows the posting, the **CV Version** chosen for that **Job**, and "Not on my CV"; the user can ask it anything about the **Job**, including to write a **Cover Letter**. The **CV Version** can be switched in the middle of the chat; earlier replies stay as written. What the user says in it can be used for that **Job**'s **Cover Letters** but never joins the **Profile**. Without a **Profile** there is no **Job Chat**.
_Avoid_: Assistant, Copilot, Interview
