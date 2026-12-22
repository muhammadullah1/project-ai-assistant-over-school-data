# School Assistant mobile

The Expo client uses the school API in the parent project. Set up the database, imported records and API configuration first. Start the API from the repository root with `npm run server:start`.

From this directory, run `npm ci` on a fresh checkout. On a trusted network, use `npx expo start --go --lan --port 8082` and scan the QR code with an Expo Go client compatible with SDK 58. Metro forwards POST /api/chat and /api/transcribe to localhost port 5000. Devices on the network can query the school API through Metro. Only use authorized test records on a private development network.

Tap the mic in Expo Go, grant access, speak English and tap stop. The Mac backend transcribes the recording with Whisper. Edit the text before sending. Restart Metro after updating its proxy or adding native Expo packages. To override the server, set EXPO_PUBLIC_API_URL to the API base URL without /api/chat.

## Project layout

- `App.tsx` mounts the safe area provider and the assistant screen.
- `src/screens` connects the screen to the speech and chat hooks.
- `src/components` renders the microphone, question input, suggestions and answers.
- `src/hooks` manages recognition, permissions, cancellation and chat state.
- `src/api/chat.ts` validates responses and extracts source labels.
- `src/config/api.json` defines the backend port, chat route and request timeout. Metro shares this file.
- `src/config/assistant.ts` resolves the API URL, language, question limit and prompts.
- `src/theme` contains shared colors.

Copy `.env.example` to `.env.local` for optional public settings. Restart Metro after changes. Keep credentials in the backend only.

## Checks

Run `npm run check` for TypeScript and `npm test` for a Chrome test using the web export, simulated speech and mock responses. Leave EXPO_PUBLIC_API_URL unset for this test.

For integration testing with the school API running, start Metro with `npx expo start --web --localhost --port 8082` and run `npm run test:live` in a separate terminal.
