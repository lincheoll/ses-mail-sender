# AWS SES Bulk Mail Sender

## Overview

A single-execution web application for sending emails to users via AWS SES.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Mail**: AWS SES (@aws-sdk/client-sesv2)
- **CSV**: papaparse
- **Template**: EJS

## Architecture

```
src/
├── app/
│   ├── page.tsx                 # Main UI (template selection, CSV upload, sending)
│   ├── layout.tsx
│   └── api/
│       ├── templates/
│       │   └── route.ts         # GET: list, POST: create
│       ├── templates/[name]/
│       │   └── route.ts         # GET: read, PUT: update, DELETE: delete
│       ├── send/
│       │   └── route.ts         # POST: send emails via AWS SES
│       └── preview/
│           └── route.ts         # POST: render template preview
├── components/
│   ├── TemplateEditor.tsx       # HTML editor (textarea)
│   ├── TemplatePreview.tsx      # Isolated iframe preview
│   ├── CsvUploader.tsx          # CSV upload + field mapping UI
│   ├── SendProgress.tsx         # Real-time progress display
│   ├── LanguageSwitcher.tsx     # EN/KO language toggle
│   └── TemplateList.tsx         # Template list/selection
├── lib/
│   ├── ses.ts                   # AWS SES client configuration
│   ├── csv.ts                   # CSV parsing utility
│   └── template.ts              # Template filesystem CRUD
├── i18n/
│   ├── client.tsx               # i18n provider and useI18n hook
│   └── messages/
│       ├── en.json              # English translations
│       └── ko.json              # Korean translations
└── types/
    └── index.ts                 # Type definitions
scripts/
└── send.ts                      # CLI tool for bulk sending
templates/                       # HTML template storage folder
```

## Core Features

### 1. Template Management

- Filesystem-based (`templates/*.html`)
- EJS syntax: `<%= variable %>` (e.g., `<%= email %>`, `<%= name %>`)
- CRUD: list, create, update, delete

### 2. CSV Processing

- First row: field headers
- `email` field required
- Other fields auto-mapped to template variables

### 3. HTML Preview

- Style isolation using iframe + srcdoc
- Sandbox mode blocks scripts
- Renders same as actual email clients

### 4. AWS SES Email Sending

- Real-time progress streaming
- Event types: `progress`, `success`, `error`, `complete`
- Rate limiting: max 14 emails/second (SES default limit)

### 5. Send Report

- Download full report as CSV after sending
- Download failed recipients for retry
- Records: email, status, message, messageId, timestamp

### 6. i18n Support

- English (default) and Korean
- Language switcher in header
- Client-side language switching with localStorage persistence

### 7. CLI Support

Send emails directly from command line without running the web server.

## Environment Variables (.env.local)

```
AWS_REGION=ap-northeast-2
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
NEXT_PUBLIC_SES_FROM_EMAIL=noreply@example.com
```

## Running

### Web UI

```bash
npm run dev   # Development server (localhost:3000)
npm run build && npm start  # Production
```

### CLI

```bash
# Basic usage
npm run send -- --csv ./recipients.csv --template welcome --subject "Hello!"

# With options
npm run send -- --csv ./users.csv --template promo --subject "Sale!" --rate 10

# Dry run (validate without sending)
npm run send -- --csv ./users.csv --template test --subject "Test" --dry-run

# Save report to specific file
npm run send -- --csv ./users.csv --template welcome --subject "Hi" --output ./report.csv
```

#### CLI Options

| Option | Required | Description |
|--------|----------|-------------|
| `--csv <path>` | Yes | Path to CSV file with recipients |
| `--template <name>` | Yes | Template name (from templates/ folder) |
| `--subject <text>` | Yes | Email subject (supports `<%= variable %>`) |
| `--from <email>` | No | From email (default: env variable) |
| `--rate <number>` | No | Emails per second (default: 14, max: 14) |
| `--dry-run` | No | Validate without sending |
| `--output <path>` | No | Save report to CSV file |

## Development Guidelines

- Simplicity first: no complex DB/ORM
- Template management via filesystem
- Clear error handling
- Stable streaming connection
