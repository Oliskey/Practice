import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { tasks, stages } from "@/lib/course";
export async function GET(){
 const user=await getSession();
 if(!user)return NextResponse.json({error:"Sign in first."},{status:401});
 if(user.role==="TEACHER"){
  const activeCodes=await db.classCode.findMany({where:{teacherId:user.id,active:true},select:{id:true}});
  const activeCodeIds=activeCodes.map(code=>code.id);
  const rows=activeCodeIds.length?await db.submission.findMany({
   where:{user:{classCodeId:{in:activeCodeIds}}},
   include:{user:{select:{id:true,name:true,email:true,className:true}}},
   orderBy:{createdAt:"desc"}
  }):[];
  const students=activeCodeIds.length?await db.user.findMany({
   where:{role:"STUDENT",classCodeId:{in:activeCodeIds}},
   select:{id:true,name:true,email:true,className:true,submissions:{select:{assignment:true,status:true}}},
   orderBy:{name:"asc"}
  }):[];
  const progress=students.map(s=>({id:s.id,name:s.name,email:s.email,className:s.className,approved:s.submissions.filter(x=>x.status==="APPROVED").length,submitted:s.submissions.length}));
  return NextResponse.json({submissions:rows,students:progress});
 }
 const rows=await db.submission.findMany({where:{userId:user.id},orderBy:{assignment:"asc"}});
 const completed=new Set(rows.map(x=>x.assignment));
 const unlocked=stages.map((s,i)=>i===0||stages[i-1].tasks.every(t=>completed.has(t.id)));
 const unlockedTasks=tasks.map((task,index)=>index===0||completed.has(tasks[index-1].id));
 return NextResponse.json({submissions:rows,unlocked,unlockedTasks,completed:completed.size});
}
export async function POST(req:Request){
 const user=await getSession();
 if(!user||user.role!=="STUDENT")return NextResponse.json({error:"Only students can submit work."},{status:403});
 try{
  const membership=user.classCodeId?await db.classCode.findFirst({where:{id:user.classCodeId,active:true,teacherId:{not:null}},select:{id:true}}):null;
  if(!membership)return NextResponse.json({error:"Join an active class before submitting your work."},{status:403});
  const b=await req.json();const assignment=Number(b.assignment);const task=tasks.find(t=>t.id===assignment);
  if(!task||!b.fileUrl||!b.fileName||!String(b.reflection||"").trim())return NextResponse.json({error:"Upload your design and write a short reflection."},{status:400});
  const prior=await db.submission.findUnique({where:{userId_assignment:{userId:user.id,assignment}}});
  if(prior&&prior.status==="APPROVED")return NextResponse.json({error:"This assignment has already been approved."},{status:409});
  if(assignment>1){const previous=await db.submission.findUnique({where:{userId_assignment:{userId:user.id,assignment:assignment-1}},select:{id:true}});if(!previous)return NextResponse.json({error:"Submit the previous lesson to unlock this one."},{status:403});}
  const row=await db.submission.upsert({
   where:{userId_assignment:{userId:user.id,assignment}},
   create:{userId:user.id,assignment,fileUrl:b.fileUrl,fileName:b.fileName,projectUrl:b.projectUrl||null,reflection:String(b.reflection).slice(0,1200)},
   update:{fileUrl:b.fileUrl,fileName:b.fileName,projectUrl:b.projectUrl||null,reflection:String(b.reflection).slice(0,1200),status:"PENDING",score:null,rubric:Prisma.DbNull,feedback:null,correction:null,reviewedBy:null,reviewedAt:null}
  });
  return NextResponse.json({submission:row});
 }catch{return NextResponse.json({error:"Could not submit your work."},{status:500});}
}
