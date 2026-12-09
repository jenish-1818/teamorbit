import { Agenda } from "agenda";
import clientPromise from "@/lib/db/mongodb";

let agendaInstance: Agenda | null = null;

export async function getAgenda(): Promise<Agenda> {
  if (agendaInstance) return agendaInstance;

  const client = await clientPromise;
  const db = client.db(process.env.MONGODB_DB || "teamorbit");

  const { MongoBackend } = require("@agendajs/mongo-backend");

  agendaInstance = new Agenda({
    backend: new MongoBackend({ 
      address: process.env.MONGODB_URI, 
      collectionName: "agendaJobs" 
    }),
    maxConcurrency: 20,
    defaultConcurrency: 5,
    defaultLockLifetime: 60000,
  } as any);

  return agendaInstance;
}

export async function enqueueJob(
  jobName: string,
  data: Record<string, unknown>,
  options?: { when?: Date | string }
) {
  const agenda = await getAgenda();
  if (options?.when) {
    return await agenda.schedule(options.when, jobName, data);
  }
  return await agenda.now(jobName, data);
}
