Product Requirements Document (PRD): Summit
Project Name	Summit
Type	Executive AI Productivity Suite (PWA)
Status	Draft v1.0
Target Audience	Executives, Founders, High-Output Operators
Core Value	Unifies fragmented workflows (Email, Cal, Drive) into a proactive "Command Center" powered by AI agents.

Export to Sheets

1. User Experience & Design Language
1.1 Layout Philosophy
The application utilizes a "Bento Grid" aesthetic—highly modular, information-dense but organized tiles. It is designed to be "glanceable" first, "deep-dive" second.

1.2 Global Navigation Structure
Container: Full-width, responsive fluid container (100vw).

Top Navigation (Global Context):

Left: Summit Logo & Breadcrumbs.

Center: Global AI Command Bar (cmd+k) – "Ask Summit to find a file or draft an email."

Right: User Profile, Connectivity Status (e.g., "Agents Active"), Notifications.

Collapsible Left Navigation (Sidebar):

State: Expanded (Icon + Label) vs. Collapsed (Icon Only).

Items: Dashboard (Home), Inbox, Tasks, Calendar, Intelligence (News), Settings.

Bottom: "Focus Mode" toggle (hides all chrome for deep work).

Main Content Area:

Dynamic Bento Grid.

On Mobile: Stacks vertically.

On Desktop: Masonry/Grid layout.

1.3 PWA & Mobile Responsiveness
Mobile-First Grid: The Bento tiles must reflow from a multi-column desktop view to a single-column mobile view.

Installability: Must pass Lighthouse PWA checks (manifest.json, service workers, icon sets).

Touch Optimizations: Swipe actions on email rows (Archive/Task), large touch targets for buttons.

2. Technical Architecture
2.1 The Stack
Frontend: Next.js 14 (App Router), React, TypeScript.

UI Framework: ShadCN UI + Tailwind CSS + Framer Motion (for tile transitions).

PWA Engine: next-pwa or serwist.

Backend API: Python (FastAPI). Hosted on a separate service (e.g., Railway/Render/AWS).

Orchestration: LangChain & LangGraph (Python).

Database & Auth: Supabase (PostgreSQL + Auth + Storage + Vector).

Integrations: Google Workspace API (Gmail, Calendar, Drive).

2.2 Data Flow Diagram
User Action → Next.js UI

API Call → Python FastAPI

Agent Processing → LangGraph (Reasoning Loop)

External Fetch → Google APIs (Gmail/Drive)

State Persistence → Supabase (Tasks/Logs/Embeddings)

Realtime Update → Supabase Realtime → Next.js UI

3. Core Features Modules
Module A: The "Command Center" (Dashboard)
View: The default landing page.

Bento Tiles:

The Briefing: "Good Morning, [Name]. You have 3 urgent emails and 1 conflict."

Next Up: Visual countdown to next meeting + "Join" button.

Inbox Pulse: Mini-chart showing unread volume vs. priority items.

Quick Actions: 4 buttons triggering agents ("Draft Update," "Block Focus Time," "Triage Inbox").

Module B: AI-Native Email Client
View: Full-page email client, but reimagined.

Features:

The Triage Agent: Pre-filters emails into "Focus," "Review," and "Junk" before you see them.

Context Sidebar: When reading an email, a sidebar shows:

Sender Profile: Who is this? (LinkedIn/CRM data).

History: Last 3 interactions.

Related Files: Drive docs mentioned in the thread.

AI Actions:

Drafting: "Reply positively and attach the Q3 deck."

Task Extraction: Highlight text → "Create Task."

Module C: Executive Task Board
View: Kanban or List view (Toggleable).

Features:

Unified Sources: Tasks come from user input, Email extraction, and Document comments.

Smart Blocking: Drag a task onto the "Calendar" sidebar to block time for it.

Delegation: Assign a task to a contact via email. The AI tracks their reply to mark it "Done."

Module D: Intelligence & News
View: A masonry feed of insights.

Features:

Competitor Watch: RAG-based search for competitor moves relevant to your Drive documents.

Meeting Dossiers: Auto-generated PDF-style briefs 15 mins before meetings.

4. Database Schema (Supabase)
Table: users
Standard Supabase Auth fields.

google_access_token (Encrypted).

preferences (JSONB: Tone settings, Work hours).

Table: tasks
id (UUID)

user_id (FK)

title (Text)

status (Enum: todo, in_progress, done, waiting)

priority (1-5)

source_type (email, manual, meeting)

source_id (Gmail ID or Cal Event ID)

due_date (Timestamp)

embedding (Vector: for semantic search)

Table: interactions (Memory)
Used by agents to remember context.

id (UUID)

content (Text: Summary of email/meeting)

entities (Array: People/Companies involved)

embedding (Vector)

5. Implementation Roadmap (Phase 1 MVP)
Step 1: Foundation
Initialize Next.js + ShadCN.

Implement Supabase Auth (Google Provider).

Set up PWA manifest.

Build the App Shell (Top Nav, Collapsible Sidebar).

Step 2: The Data Layer (Python)
Set up FastAPI.

Build the GmailService class to fetch/send emails.

Build the TriageAgent (LangChain) to score emails 1-5.

Step 3: The Dashboard
Build the Bento Grid layout.

Connect "Briefing Tile" to the Triage Agent.

Step 4: Task & Email Integration
Build the Email Detail view.

Implement "Email to Task" flow (Frontend drag-and-drop or button click → Supabase write).

6. Frontend Specification (ShadCN + Layout)
The App Shell (layout.tsx)
TypeScript

// Concept Structure
export default function RootLayout({ children }) {
  return (
    <div className="flex h-screen w-full bg-background">
      {/* Collapsible Sidebar */}
      <Sidebar className="hidden md:flex w-64 border-r" /> 
      
      <div className="flex flex-col flex-1">
        {/* Top Navigation */}
        <Header className="h-14 border-b px-4 flex items-center justify-between" />
        
        {/* Main Scrollable Area */}
        <main className="flex-1 overflow-auto p-4 md:p-6">
           {children}
        </main>
        
        {/* Mobile Bottom Nav (Optional for PWA) */}
        <MobileNav className="md:hidden fixed bottom-0" />
      </div>
    </div>
  )
}
The Bento Grid (page.tsx)
TypeScript

import { BentoGrid, BentoCard } from "@/components/ui/bento"

export default function Dashboard() {
  return (
    <BentoGrid className="grid-cols-1 md:grid-cols-4 gap-4">
      {/* 2x2 Main Briefing */}
      <BentoCard className="col-span-1 md:col-span-2 md:row-span-2" title="Daily Briefing">
         <BriefingComponent />
      </BentoCard>
      
      {/* 1x2 Inbox Pulse */}
      <BentoCard className="col-span-1 md:col-span-1 md:row-span-2" title="Inbox Pulse">
         <InboxList limit={5} />
      </BentoCard>

      {/* 1x1 Quick Action */}
      <BentoCard className="col-span-1" title="New Task">
         <QuickTaskInput />
      </BentoCard>
      
      {/* ... more tiles */}
    </BentoGrid>
  )
}
7. Next Steps for You
Repo Setup: Initialize the Next.js project with npx create-next-app@latest.

Dependencies: Install ShadCN, Lucide Icons, and Supabase Client.

Backend: Create a separate Python folder for the API.

Would you like me to start by generating the Manifest.json and PWA configuration so you can get the "Install on Phone" feature working immediately?