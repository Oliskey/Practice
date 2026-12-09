# Oliskey Canva Academy
A six-stage graphic design learning platform for children, with exactly 18 practical assignments and two roles: Student and Teacher.

## Stack
- Next.js App Router
- Neon PostgreSQL + Prisma
- Vercel private Blob storage for student design uploads
- Signed, HTTP-only session cookies

## Local setup
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in the values.
4. Create a Neon PostgreSQL database and set `DATABASE_URL` to its pooled connection string.
5. Set a random `AUTH_SECRET` (at least 32 characters) and a private `TEACHER_SETUP_CODE`.
6. Run `npx prisma db push`.
7. Run `npm run dev`.

## Vercel setup
Add `DATABASE_URL`, `AUTH_SECRET`, and `TEACHER_SETUP_CODE` to the Vercel project's Production, Preview and Development environments. Add `GMAIL_USER` and `GMAIL_APP_PASSWORD` for password recovery email. Deploy after environment variables are saved.

## Account creation
Choose Student or Teacher on the Create account screen.
- Students can register with or without a class code. If they have a valid active code, they are added to that class. They can join a class later.
- Teachers need the private `TEACHER_SETUP_CODE` from the academy owner. Never share this code publicly.
- Both account types can sign in after successful registration. Only Student and Teacher roles exist.

## Marking
The teacher marks seven criteria: creativity (25), colour and contrast (15), typography (15), layout and alignment (15), message and purpose (15), originality (10), presentation and neatness (5). The pass mark is 75/100. All three assignments in a stage must be approved before the next stage unlocks.

## Upload safety
Only PNG, JPG, WEBP and PDF files up to 4 MB are accepted. Files are stored in a private Blob store. Access is checked against the signed-in student or teacher's submission record.

## Neon database connection
1. Create a free PostgreSQL project at https://console.neon.tech/.
2. In Neon, copy the pooled connection string. It should begin with `postgresql://` and include `sslmode=require`.
3. In Vercel, open the `oliskey-canva-academy` project → Settings → Environment Variables.
4. Add a variable named `DATABASE_URL` with that connection string for Production, Preview and Development.
5. Redeploy the project. The build runs `prisma db push` automatically when `DATABASE_URL` exists, creating the academy tables.
6. Never commit the connection string to GitHub or paste it into public messages.

The academy's private Vercel Blob store and `BLOB_READ_WRITE_TOKEN` are already connected. `AUTH_SECRET` and `TEACHER_SETUP_CODE` are stored as encrypted Vercel environment variables.
