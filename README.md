# to.do

A modern, minimalist todo application with Pomodoro timer integration.

**Website:** https://obliviex.github.io/to.do/

**Mac app:** [to.do.dmg](https://github.com/Obliviex/to.do/releases/latest/download/to.do.dmg) (Apple Silicon, macOS 13 or later)

**Windows app:** [to.do-Setup.exe](https://github.com/Obliviex/to.do/releases/latest/download/to.do-Setup.exe) (Windows 11)

**In your browser:** https://todo-phi-silk.vercel.app

## Features

- Task management with add, edit, delete, and complete functionality
- Reminders: an alarm on any task, with sound, a notification and 10 more minutes if you need them
- Pomodoro timer with customizable duration
- Multiple timer modes: Pomodoro (25 min), Short Break (5 min), Long Break (10 min)
- Custom timer duration input (1-120 minutes)
- Dynamic background colors based on timer mode
- Task statistics and streak tracking
- Responsive design with mobile support
- **List Organization**: Group tasks into custom lists/projects
- **Streak Tracking**: Track consecutive days with completed tasks
- **Progress Stats**: Visual chart showing task completion over the last 7 days
- **Search & Sort**: Filter tasks by search query and sort by date or name
- **Responsive Design**: Works seamlessly on desktop and mobile
- **Local-First**: All data stored locally using IndexedDB (Dexie.js)
- **Sync**: Optional, with a code instead of an account. Tasks are encrypted on the device with a key made from the code.
  `api/sync.ts` keeps the encrypted copy in a Redis database (Upstash, connected to the Vercel project)

## Tech Stack

- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS** for styling with custom theme
- **Zustand** for state management
- **Dexie.js** for IndexedDB persistence
- **Recharts** for progress visualization
- **Lucide React** for icons

## Design

- Light theme with near-white background (#FAFAF8)
- Monospace typography (JetBrains Mono / IBM Plex Mono)
- Clean green accent (#3FAE6A) for primary actions
- Card-based layout with thin borders
- Terminal/dev-tool aesthetic

## Setup

1. Clone the repository:
```bash
git clone <your-repo-url>
cd to-do-app
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:5173](http://localhost:5173) in your browser

## Build

To create a production build:
```bash
npm run build
```

## Mac and Windows apps

Both are in `desktop/`: an Electron window around the same page, plus updates and, on a Mac, Touch ID.

```bash
cd desktop
npm install
npm start       # try it
npm run dist    # makes desktop/release/to.do.dmg
```

The Windows app is built and tried out on Windows by the "Windows app" workflow on GitHub, which keeps
the tested `to.do-Setup.exe`.

To release a new version, raise `version` in `desktop/package.json`, run `npm run dist` and the workflow, and
attach `to.do.dmg` and `to.do-Setup.exe` to one GitHub release tagged with that version, like `v1.0.1`. Lines starting with `- ` in
the release notes show up in the app, except those under "Good to know". Installed apps find the
release, download it and offer a restart.

## License

MIT
