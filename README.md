# WorldSmart Dashboard
## Project Overview
I work for a company named WorldSmart. They use Zendesk as a ticketing system for their customers. This dashboard uses the Zendesk API to build an overview of current stats of tickets and support agents.
## Features
- List of agents
    - Shows a progress bar based on how far they are into their shift.
    - Progress bar changes colour based on how on track they are to meet a ticket closure goal, if they continued the way they are now for their entire shift they would reach: under 9 tickets = red, 9-11 tickets = yellow, 12+ tickets = green and 24+ tickets = blue.
- Each state (in Australia, some are combined as they fall under the same duristiction for the business) has its own card views for New (unassigned), Open, Urgent and Solved (closed) tickets at any given time.
    - Each state also has a clock above the state to show what time it is in any given state, dynamically updating with daylight savings causing mixed states to split to different times.
- Superuser password at the top that updates everyday that allows us to login into any customers system, copies upon clicking.
- Voicemails button that updates whenever a voicemail ticket comes through, causing the bar at the top to flash red (these require immediate action).
- Ability to place any agent on sick leave (resets each day), which will grey their bar out and show a sick emoji.
- Ability to add annual leave for any agent, showing a plane emoji next to their name.
    - Annual Leave view, to show any upcoming leave for agents.
- Light & dark mode preference
## Screenshots
<img width="2557" height="1254" alt="image" src="https://github.com/user-attachments/assets/53712bb0-4370-46f9-a67a-5eacd549a670" />

## Disclaimer/Information
You can download this locally and use a copy of it with the NO_API mode (defined in .env) and it will put placeholder stats.
You could disable NO_API and enter credentials for your own Zendesk workspace if desired.
maps.json defines which views to include and which users to display, along with some other configuration.
## Licence
There is no Licence for this project, meaning you cannot use this commercially.
If you wish to use this code please contact me via Discord or Email, found on my profile, thanks.
