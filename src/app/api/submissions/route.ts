import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { get } from "@vercel/blob";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { tasks, stages, rubric } from "@/lib/course";

export const runtime = "nodejs";
export const maxDuration = 60;

type Assessment = {
  rubric: Record<string, number>;
  feedback: string;
  correction: string;
};

async function assessDesign(input: { imageUrl: string; assignment: number; reflection: string; fileName: string }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Automatic marking is not connected yet. The academy owner must add the OPENAI_API_KEY in Vercel.");
  const blobUrl = new URL(input.imageUrl);
  if (!blobUrl.pathname.includes("/student-work/")) throw new Error("This upload could not be verified. Please upload your design again.");
  const blob = await get(input.imageUrl, { access: "private" });
  if (!blob || blob.statusCode !== 200) throw new Error("The uploaded design could not be opened. Please upload it again.");
  const contentType = blob.blob.contentType || "";
  if (!["image/png", "image/jpeg", "image/webp"].includes(contentType)) {
    throw new Error("For automatic design marking, please upload your design as PNG, JPG or WEBP. Export your Canva design as an image first.");
  }
  const bytes = Buffer.from(await new Response(blob.stream).arrayBuffer());
  if (bytes.length > 4 * 1024 * 1024) throw new Error("The image is too large. Please upload an image under 4 MB.");
  const task = tasks.find((item) => item.id === input.assignment);
  if (!task) throw new Error("This lesson could not be found.");
  const rubricGuide = rubric.map((item) => `${item.key}: 0 to ${item.max}`).join(", ");
  const prompt = `
You are the independent design assessor for OLISKEY Canva Academy. Assess the student's submitted design image against the exact lesson brief below.

LESSON: ${task.title}
LESSON SUMMARY: ${task.summary}
LEARNING OBJECTIVES:
${task.objectives.map((objective) => "- " + objective).join("\n")}
WHAT THE STUDENT WAS TAUGHT:
${task.steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}
DESIGN TASK: ${task.brief}
REQUIREMENTS:
${task.requirements.map((item) => "- " + item).join("\n")}
STUDENT REFLECTION: ${input.reflection}

Score each category using these maximums: ${rubricGuide}.
Return a fair score based on what can actually be seen in the image. Check whether the design answers the brief, follows the lesson, meets the requirements, communicates clearly, has readable text, sensible colour/contrast, layout, and presentation.
IMPORTANT FAIRNESS RULES:
- Do not demand that the student copies the sample image, layout, colours, or exact style.
- Reward a good original solution even when it looks different from the example.
- Do not invent text or features that are not visible.
- Do not give full marks just for uploading an image. Judge the actual design.
- For originality, judge whether the student made their own visible design choices. You cannot prove from one image whether someone copied work, so do not claim plagiarism or guarantee originality.
- If some details are too small or unclear to read, say so and score only what you can verify.
- Give useful, kind feedback in simple English. Tell the student what is good and the most important things to improve.
- Pass mark is 75/100. A student should pass if the design meets the main task and requirements at a good standard, even if it is not perfect.
Return ONLY valid JSON with this exact shape:
{"rubric":{"creativity":0,"colour":0,"type":0,"layout":0,"purpose":0,"originality":0,"presentation":0},"feedback":"2-4 short sentences explaining what is good and why.","correction":"If total is below 75, give clear numbered actions the student should do. If total is 75 or more, return an empty string."}
`;
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_VISION_MODEL || "gpt-4.1-mini",
      temperature: 0.2,
      max_completion_tokens: 1200,
      response_format: { type: "json_object" },
      messages: [{
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: `data:${contentType};base64,${bytes.toString("base64")}`, detail: "high" } }
        ]
      }]
    })
  });
  const result = await response.json();
  if (!response.ok) {
    console.error("[ai-assessment] OpenAI error:", result?.error?.message || response.status);
    throw new Error("The design checker could not assess this image right now. Please try again in a moment.");
  }
  const raw = result?.choices?.[0]?.message?.content;
  if (typeof raw !== "string") throw new Error("The design checker returned an unreadable result. Please try again.");
  let parsed: Assessment;
  try { parsed = JSON.parse(raw) as Assessment; }
  catch { throw new Error("The design checker could not read its result. Please try again."); }
  const cleanScores: Record<string, number> = {};
  for (const item of rubric) {
    const value = Number(parsed.rubric?.[item.key]);
    cleanScores[item.key] = Number.isFinite(value) ? Math.max(0, Math.min(item.max, Math.round(value))) : 0;
  }
  const total = rubric.reduce((sum, item) => sum + cleanScores[item.key], 0);
  return {
    score: total,
    rubric: cleanScores,
    feedback: String(parsed.feedback || "Your design has been checked against the lesson task.").slice(0, 2000),
    correction: total >= 75 ? null : String(parsed.correction || "Please improve the design using the feedback and submit it again.").slice(0, 1200),
    status: total >= 75 ? "APPROVED" as const : "NEEDS_CORRECTION" as const
  };
}

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (user.role === "TEACHER") {
    const activeCodes = await db.classCode.findMany({ where: { teacherId: user.id, active: true }, select: { id: true } });
    const activeCodeIds = activeCodes.map((code) => code.id);
    const rows = activeCodeIds.length ? await db.submission.findMany({
      where: { user: { classCodeId: { in: activeCodeIds } } },
      include: { user: { select: { id: true, name: true, email: true, className: true } } },
      orderBy: { createdAt: "desc" }
    }) : [];
    const students = activeCodeIds.length ? await db.user.findMany({
      where: { role: "STUDENT", classCodeId: { in: activeCodeIds } },
      select: { id: true, name: true, email: true, className: true, submissions: { select: { assignment: true, status: true } } },
      orderBy: { name: "asc" }
    }) : [];
    const progress = students.map((student) => ({
      id: student.id, name: student.name, email: student.email, className: student.className,
      approved: student.submissions.filter((item) => item.status === "APPROVED").length,
      submitted: student.submissions.length
    }));
    return NextResponse.json({ submissions: rows, students: progress });
  }
  const rows = await db.submission.findMany({ where: { userId: user.id }, orderBy: { assignment: "asc" } });
  const approved = new Set(rows.filter((row) => row.status === "APPROVED").map((row) => row.assignment));
  const unlocked = stages.map((stage, index) => index === 0 || stages[index - 1].tasks.every((task) => approved.has(task.id)));
  const unlockedTasks = tasks.map((task, index) => index === 0 || approved.has(tasks[index - 1].id));
  return NextResponse.json({ submissions: rows, unlocked, unlockedTasks, completed: rows.length, approved: approved.size });
}

export async function POST(req: Request) {
  const user = await getSession();
  if (!user || user.role !== "STUDENT") return NextResponse.json({ error: "Only students can submit work." }, { status: 403 });
  try {
    const membership = user.classCodeId ? await db.classCode.findFirst({
      where: { id: user.classCodeId, active: true, teacherId: { not: null } }, select: { id: true }
    }) : null;
    if (!membership) return NextResponse.json({ error: "Join an active class before submitting your work." }, { status: 403 });
    const body = await req.json();
    const assignment = Number(body.assignment);
    const task = tasks.find((item) => item.id === assignment);
    const fileUrl = String(body.fileUrl || "");
    const fileName = String(body.fileName || "");
    const reflection = String(body.reflection || "").trim();
    if (!task || !fileUrl || !fileName || !reflection) return NextResponse.json({ error: "Upload your design and write a short reflection." }, { status: 400 });
    const prior = await db.submission.findUnique({ where: { userId_assignment: { userId: user.id, assignment } } });
    if (prior?.status === "APPROVED") return NextResponse.json({ error: "This assignment has already been approved." }, { status: 409 });
    if (assignment > 1) {
      const previous = await db.submission.findUnique({
        where: { userId_assignment: { userId: user.id, assignment: assignment - 1 } },
        select: { status: true }
      });
      if (previous?.status !== "APPROVED") return NextResponse.json({ error: "The previous lesson must pass the automatic design check before this lesson unlocks." }, { status: 403 });
    }

    const assessment = await assessDesign({ imageUrl: fileUrl, assignment, reflection, fileName });
    const data = {
      fileUrl, fileName, projectUrl: body.projectUrl ? String(body.projectUrl).slice(0, 500) : null,
      reflection: reflection.slice(0, 1200), status: assessment.status, score: assessment.score,
      rubric: assessment.rubric as Prisma.InputJsonValue, feedback: assessment.feedback,
      correction: assessment.correction, reviewedBy: null, reviewedAt: new Date()
    };
    const submission = await db.submission.upsert({
      where: { userId_assignment: { userId: user.id, assignment } },
      create: { userId: user.id, assignment, ...data },
      update: data
    });
    return NextResponse.json({
      submission,
      automaticAssessment: {
        score: assessment.score, status: assessment.status, rubric: assessment.rubric,
        feedback: assessment.feedback, correction: assessment.correction
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not assess your work.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
