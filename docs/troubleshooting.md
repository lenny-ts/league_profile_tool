# Troubleshooting

This guide covers common problems with league_profile_tool, a local tool for viewing League of Legends profile and match data. Start with the checks below before opening an issue.

## The app does not start

- Install the latest release and restart the app.
- On Windows, check whether security software has quarantined the executable.
- If you run from source, reinstall dependencies from the lockfile and use the Node version expected by the project.
- Note any error shown on screen, including the exact wording.

## Profile or match data is missing or stale

- Confirm that you are signed in to the intended League account and region.
- Make sure the League client has finished loading before refreshing the profile.
- Restart both the League client and league_profile_tool, then refresh again.
- Check whether the missing data is recent. New matches can take time to appear in every view.

## Charts or images do not load

- Check your network connection if the view loads remote artwork.
- Clear cached app data only after backing up anything you want to keep.
- Try a different profile or match to see whether the problem affects one record or every record.

## Updates fail

- Download the newest release manually if the built in updater cannot finish.
- Close the app before replacing an existing installation.
- Record your current version and operating system version.

## Reporting a problem

Open an issue with:

- your league_profile_tool version;
- your operating system and version;
- the account region, without sharing passwords or tokens;
- steps that reproduce the problem;
- what you expected and what happened instead;
- screenshots or error text, with private information removed.

Do not post passwords, session tokens, or other credentials in an issue.
