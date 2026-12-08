import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { tasks, stages } from "@/lib/course";
export async function GET(){
 const user=await getSession();
 if(!user)return NextResponse.json({error:"Sign in first."},{status:401});
 if(user.role==="TEACHER"){
  const rows=await db.submission.findMany({include:{user:{select:{id:true,name:true,email:true,className:true}}},orderBy:{createdAt:"desc"}});
  const students=await db.user.findMany({where:{role:"STUDENT"},select:{id:true,name:true,email:true,className:true,submissions:{select:{assignment:true,status:true}}},orderBy:{name:"asc"}});const progress=students.map(s=>({id:s.id,name:s.name,email:s.email,className:s.className,approved:s.submissions.filter(x=>x.status==="APPROVED").length,submitted:s.submissions.length}));return NextResponse.json({submissions:rows,students:progress});
 }
 const rows=await db.submission.findMany({where:{userId:user.id},orderBy:{assignment:"asc"}});
 const approved=new Set(rows.filter(x=>x.status==="APPROVED").map(x=>x.assignment));
 const unlocked=stages.map((s,i)=>i===0||stages[i-1].tasks.every(t=>approved.has(t.id)));
 return NextResponse.json({submissions:rows,unlocked,completed:approved.size});
}
export async function POST(req:Request){
 const user=await getSession();
 if(!user||user.role!=="STUDENT")return NextResponse.json({error:"Only students can submit work."},{status:403});
 try{
  const b=await req.json();const assignment=Number(b.assignment);const task=tasks.find(t=>t.id===assignment);
  if(!task||!b.fileUrl||!b.fileName||!String(b.reflection||"").trim())return NextResponse.json({error:"Upload your design and write a short reflection."},{status:400});
  const prior=await db.submission.findUnique({where:{userId_assignment:{userId:user.id,assignment}}});
  if(prior&&prior.status==="APPROVED")return NextResponse.json({error:"This assignment has already been approved."},{status:409});
  const all=await db.submission.findMany({where:{userId:user.id,status:"APPROVED"},select:{assignment:true}});
  const approved=new Set(all.map(x=>x.assignment));const stageIndex=Math.floor((assignment-1)/3);
  if(stageIndex>0){const previous=[1,2,3].map(n=>stageIndex*3-3+n);if(!previous.every(n=>approved.has(n)))return NextResponse.json({error:"Finish and get approval for all 3 assignments in the previous stage first."},{status:403});}
  const row=await db.submission.upsert({
   where:{userId_assignment:{userId:user.id,assignment}},
   create:{userId:user.id,assignment,fileUrl:b.fileUrl,fileName:b.fileName,projectUrl:b.projectUrl||null,reflection:String(b.reflection).slice(0,1200)},
   update:{fileUrl:b.fileUrl,fileName:b.fileName,projectUrl:b.projectUrl||null,reflection:String(b.reflection).slice(0,1200),status:"PENDING",score:null,rubric:Prisma.DbNull,feedback:null,correction:null,reviewedBy:null,reviewedAt:null}
  });
  return NextResponse.json({submission:row});
 }catch{return NextResponse.json({error:"Could not submit your work."},{status:500});}
}
