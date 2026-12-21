# Tulasiram Cheedella - AI Engineer Portfolio

**Live site:** https://portfolio-gamma-nine-27.vercel.app

A multi-page portfolio built for recruiters and collaborators. It showcases my projects, achievements, certifications, learning roadmap, and resume in a fast, animated interface with a private admin panel for updating content without touching code.

## What it does

- **Projects & case studies:** detailed project pages with tags, tech stack, outcomes, and live/repository links.
- **Achievements journal:** searchable updates with categories, images, external links, and roadmap connections.
- **Interactive roadmap:** milestones, skills, progress tracking, and a weekly learning timeline.
- **Verified resume gate:** visitors verify with Google before downloading my resume, so I can see interest, collect recruiter emails, and follow up on networking opportunities.
- **Private admin CMS:** Google-protected admin panel to manage profile, projects, updates, socials, certifications, education, experience, skills, and roadmap data in Firestore.
- **Owner tools:** inbox, resume-download logs, visitor analytics, Excel export, JSON backup, and theme customization.
- **Portfolio experience:** responsive dark/light themes, command palette, custom cursor, page transitions, and an in-browser portrait cutout studio.

## How I built it

1. **Researched the visual direction** by collecting themes and interaction ideas across 21st.dev, Dribbble, Vibrant, and other design sources.
2. **Wrote a detailed Markdown prompt** describing the complete portfolio experience, pages, data model, and interactions.
3. **Built the first version in Google AI Studio**, tested it, found missing features, and fixed the gaps.
4. **Added the resume verification flow** to track where my resume goes and create networking opportunities through verified emails.
5. **Used DeepSeek to build the remaining editing features**, turning all portfolio data into an editable admin CMS.
6. **Supervised and cross-verified every task** with code review, manual checks, TypeScript linting, automated tests, and production build verification.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Backend:** Firebase Authentication and Cloud Firestore with role-based security rules
- **Media:** MediaPipe Tasks Vision for portrait cutout, SheetJS for Excel exports
- **Deployment:** Vercel

## Run locally

```bash
npm install
npm run dev
```

Other useful commands:

```bash
npm run lint
npm test
npm run build
```

The admin area is available at `/admin` and is restricted to the verified owner account.

## Connect

- GitHub: https://github.com/sriram9540
- LinkedIn: https://linkedin.com/in/tulasiram-cheedella-29746638b
- Email: cheedellatulasiram@gmail.com
