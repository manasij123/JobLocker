import FileSearchLoader from "@/components/FileSearchLoader";

export default function Loading() {
  return (
    <FileSearchLoader
      fullScreen
      message="Searching & Loading Job Dossiers..."
      subMessage="Fetching your saved applications and exam notifications from the server"
    />
  );
}
