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
A kind of role the user is looking for: software engineer, frontend, full-stack, or junior-friendly ML.
_Avoid_: Job type, category

**Profile**:
The user's one background for every **Target Role**: CV text, plus free-text extras when the CV leaves something out. It is the only source of facts for a **Match Score** or **Cover Letter**; location, seniority, language, and **Target Role** are **Filters** instead.
_Avoid_: Resume data, user info, preferences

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
