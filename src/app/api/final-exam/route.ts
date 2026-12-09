import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { finalExamQuestions } from "@/lib/final-exam";

async function examAccess(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { classCodeId: true } });
  if (!user?.classCodeId) return { allowed: false, completed: 0 };
  const activeClass = await db.classCode.findFirst({
    where: { id: user.classCodeId, active: true, teacherId: { not: null } },
    select: { id: true }
  });
  if (!activeClass) return { allowed: false, completed: 0 };
  const completed = await db.submission.count({ where: { userId, status: "APPROVED" } });
  return { allowed: completed >= 18, completed };
}

export async function GET() {
  const user = await getSession();
  if (!user || user.role !== "STUDENT") return NextResponse.json({ error: "Student access only." }, { status: 403 });
  const access = await examAccess(user.id);
  const attempts = await db.examAttempt.findMany({
    where: { userId: user.id },
    select: { id: true, score: true, total: true, percentage: true, passed: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 10
  });
  return NextResponse.json({
    allowed: access.allowed,
    completedLessons: access.completed,
    totalLessons: 18,
    attempts,
    questions: access.allowed ? finalExamQuestions.map(({ id, stage, prompt, options }) => ({ id, stage, prompt, options })) : []
  });
}

export async function POST(req: Request) {
  const user = await getSession();
  if (!user || user.role !== "STUDENT") return NextResponse.json({ error: "Student access only." }, { status: 403 });
  const access = await examAccess(user.id);
  if (!access.allowed) return NextResponse.json({ error: "Complete all 18 practical lessons before taking the final CBT." }, { status: 403 });
  try {
    const body = await req.json();
    const answers = body.answers && typeof body.answers === "object" ? body.answers : {};
    const score = finalExamQuestions.reduce((sum, question) =>
      sum + (String(answers[question.id] ?? "") === question.options[question.answer] ? 1 : 0), 0);
    const total = finalExamQuestions.length;
    const percentage = Math.round((score / total) * 100);
    const passed = percentage >= 75;
    const attempt = await db.examAttempt.create({
      data: { userId: user.id, answers, score, total, percentage, passed },
      select: { id: true, score: true, total: true, percentage: true, passed: true, createdAt: true }
    });
    const review = finalExamQuestions.map(question => ({
      id: question.id, stage: question.stage, prompt: question.prompt,
      options: question.options, correctAnswer: question.options[question.answer],
      selectedAnswer: String(answers[question.id] ?? ""),
      explanation: question.explanation,
      correct: String(answers[question.id] ?? "") === question.options[question.answer]
    }));
    return NextResponse.json({ attempt, review });
  } catch {
    return NextResponse.json({ error: "Could not save your exam. Please try again." }, { status: 400 });
  }
}
