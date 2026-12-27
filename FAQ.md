# Frequently asked questions

## What is league_profile_tool?

It is a Hextech-inspired tool for League of Legends profile customisation. It is built with Tauri v2 and React, and it features real-time LCU sync, custom status management and automated updates.

## Where do I start?

Start with the [README](README.md). It is the main source for installation and usage instructions, and it should be checked before opening an issue.

## Why is my profile not syncing?

Check the following, in order:

1. Make sure the League of Legends client is running and you are signed in.
2. Restart league_profile_tool after the client has fully loaded.
3. Update to the latest release, since client changes can affect LCU sync.
4. If the problem continues, follow [SUPPORT.md](SUPPORT.md) and include your operating system, app version and the steps that reproduce it.

## Why did my custom status not update?

Confirm that the client is still running, save the status again, and give the client a moment to refresh. If only one status fails, try a shorter status with plain text to rule out a formatting problem.

## How do updates work?

The app supports automated updates. If an update does not appear, check the releases page for the latest version and compare it with the version shown in the app.

## How do I report a bug or ask for a feature?

Search the existing issues first. If nothing matches, open a new issue with a clear title, what you expected, what happened, and steps to reproduce it. Please remove account details and other private information from screenshots and logs.

## Can I contribute?

Yes. Read the contributing guidance linked from the repository, keep each pull request focused on one change, and explain how you tested it.
