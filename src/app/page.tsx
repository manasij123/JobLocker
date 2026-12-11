import { Suspense } from "react";
import { connection } from "next/server";
import { getJobsForCurrentUser } from "@/lib/jobsService";
import { getCurrentCandidateContext } from "@/lib/userProfile";
import DashboardClient from "@/components/DashboardClient";
import FileSearchLoader from "@/components/FileSearchLoader";

async function JobDashboardLoader() {
  await connection();
  const [jobs, candidate] = await Promise.all([
    getJobsForCurrentUser(),
    getCurrentCandidateContext(),
  ]);
  return (
    <DashboardClient
      initialJobs={jobs}
      candidateProfile={candidate.profile}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <FileSearchLoader
          fullScreen
          message="Searching & Loading Job Dossiers..."
          subMessage="Fetching your saved applications and exam notifications from the server"
        />
      }
    >
      <JobDashboardLoader />
    </Suspense>
  );
}
