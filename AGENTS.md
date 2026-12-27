# Instructions for an AI working on Çayxana Domino

Read [README.md](README.md) and [ROADMAP.md](ROADMAP.md) first. The owner wants an immersive first-person Azerbaijani tea house domino game for Android and iOS. Preserve the live 3D opponent, the seated player's visible hands and legs, forceful tile impacts and playable offline bot.

1. Establish the baseline. Inspect the source and run the checks in README.md. Look at the reference views under review/. Identify any failures that already exist.
2. Audit the requested milestone against the code before editing. If the user asks for review only, report findings and stop there. If asked to continue development without a narrower priority, begin with the first unfinished foundation task in ROADMAP.md.
3. Keep changes focused. Edit the source modules and rebuild. Preserve asset credits. Keep private server configuration and signing keys outside the client and archive.
4. Test the changed behavior and the offline path. For motion or layout changes, capture before and after views at the same camera pose. For networking, use two isolated clients for duels and four for team play. Clearly label any physical-device or load test you could not perform.
5. Update the roadmap checkboxes only for verified work. Add a dated entry to review/VERIFICATION.md with files, commands, results, limitations and the next task. Return the refreshed playable build and source together.

When splitting the game logic from the scene, support two or four seats and let both 2D and 3D read the same match state. Keep difficulty per bot, the view per device and the rules per match. Check the new milestones in sections 5–8, including the animated tea interaction and its sound. Treat 2v2 as a proposed first variant. The owner specified four players and left team rules open.

The 1,000-player peak is a target. Local bot simulations offer no evidence of server capacity. The owner is planning for a low-cost launch. Keep implementation and testing local unless they request an external deployment or purchase.
