import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { FolderUp, FileArchive, Github, Loader2 } from "lucide-react";
import JSZip from "jszip";
import { useMutation } from "@tanstack/react-query";

export const Route = createFileRoute("/import")({
  component: ImportPage,
});

// Assuming API exists to create a repo from bulk files
const createRepo = async (params: { name: string; files: Record<string, string> }) => {
  const { auth } = await import("@/lib/firebase");
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/repos/import`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error("Failed to create repo");
  return res.json();
};

function ImportPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"local" | "zip" | "github">("local");
  const [isProcessing, setIsProcessing] = useState(false);
  const [repoName, setRepoName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const importMutation = useMutation({
    mutationFn: createRepo,
    onSuccess: (data) => {
      setIsProcessing(false);
      navigate({ to: `/editor?repoId=${data.id}` });
    },
    onError: (err) => {
      setIsProcessing(false);
      alert("Error importing project: " + err.message);
    },
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/login" });
    }
  }, [user, loading, navigate]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-neutral-500 animate-spin" />
      </div>
    );
  }

  // Handle local directory upload
  const handleLocalDirectory = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    const fileMap: Record<string, string> = {};

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const relativePath =
        (file as unknown as { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const text = await file.text();
      fileMap[relativePath] = text;
    }

    const suggestedName =
      repoName ||
      (files[0] as unknown as { webkitRelativePath?: string }).webkitRelativePath.split("/")[0] ||
      "local-project";
    importMutation.mutate({ name: suggestedName, files: fileMap });
  };

  // Handle ZIP upload
  const handleZipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    try {
      const zip = await JSZip.loadAsync(file);
      const fileMap: Record<string, string> = {};

      const promises: Promise<void>[] = [];
      zip.forEach((relativePath, zipEntry) => {
        if (!zipEntry.dir) {
          promises.push(
            zipEntry.async("string").then((content) => {
              fileMap[relativePath] = content;
            }),
          );
        }
      });

      await Promise.all(promises);
      const suggestedName = repoName || file.name.replace(".zip", "");
      importMutation.mutate({ name: suggestedName, files: fileMap });
    } catch (err: unknown) {
      setIsProcessing(false);
      alert("Error parsing ZIP: " + err.message);
    }
  };

  const handleGitHubClick = () => {
    alert("GitHub OAuth flow placeholder. Needs backend implementation.");
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans antialiased">
      <header className="p-6 border-b border-neutral-900/50 flex items-center justify-between">
        <h1 className="text-xl font-light">Import Project</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-neutral-500">{user.email}</span>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto w-full">
        <div className="w-full max-w-2xl space-y-6 flex flex-col">
          <input
            type="text"
            placeholder="Repository Name (Optional)"
            className="w-full bg-[#0A0A0A] border border-neutral-800 text-white px-4 py-3 rounded-xl focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600"
            value={repoName}
            onChange={(e) => setRepoName(e.target.value)}
          />

          <div className="border border-neutral-800 bg-[#0A0A0A] rounded-xl overflow-hidden shadow-2xl shadow-black flex-shrink-0">
            {/* Tabs */}
            <div className="flex border-b border-neutral-800 flex-wrap sm:flex-nowrap">
              <button
                onClick={() => setActiveTab("local")}
                className={`flex-1 py-3 sm:py-4 px-2 text-xs sm:text-sm tracking-wide font-medium transition-colors whitespace-nowrap ${activeTab === "local" ? "text-white border-b-2 border-white" : "text-neutral-500 hover:text-neutral-300"}`}
              >
                Local Directory
              </button>
              <button
                onClick={() => setActiveTab("zip")}
                className={`flex-1 py-3 sm:py-4 px-2 text-xs sm:text-sm tracking-wide font-medium transition-colors whitespace-nowrap ${activeTab === "zip" ? "text-white border-b-2 border-white" : "text-neutral-500 hover:text-neutral-300"}`}
              >
                ZIP Archive
              </button>
              <button
                onClick={() => setActiveTab("github")}
                className={`flex-1 py-3 sm:py-4 px-2 text-xs sm:text-sm tracking-wide font-medium transition-colors whitespace-nowrap ${activeTab === "github" ? "text-white border-b-2 border-white" : "text-neutral-500 hover:text-neutral-300"}`}
              >
                GitHub Repo
              </button>
            </div>

            {/* Content Area */}
            <div className="p-6 sm:p-12 min-h-[250px] sm:min-h-[300px] flex flex-col items-center justify-center">
              {activeTab === "local" && (
                <div className="w-full text-center space-y-6">
                  <div className="mx-auto w-16 h-16 rounded-full bg-neutral-900 flex items-center justify-center border border-neutral-800">
                    <FolderUp className="w-6 h-6 text-neutral-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium">Select a folder</h3>
                    <p className="text-neutral-500 text-sm mt-2">
                      Upload a local directory to initialize the workspace.
                    </p>
                  </div>
                  <Button
                    onClick={() => {
                      if (fileInputRef.current) {
                        fileInputRef.current.setAttribute("webkitdirectory", "");
                        fileInputRef.current.setAttribute("directory", "");
                        fileInputRef.current.click();
                      }
                    }}
                    disabled={isProcessing}
                    className="bg-white text-black hover:bg-neutral-200"
                  >
                    {isProcessing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    Choose Directory
                  </Button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleLocalDirectory}
                  />
                </div>
              )}

              {activeTab === "zip" && (
                <div className="w-full text-center space-y-6">
                  <div className="mx-auto w-16 h-16 rounded-full bg-neutral-900 flex items-center justify-center border border-neutral-800">
                    <FileArchive className="w-6 h-6 text-neutral-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium">Upload ZIP</h3>
                    <p className="text-neutral-500 text-sm mt-2">
                      Upload a .zip file containing your project.
                    </p>
                  </div>
                  <label className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-white text-black hover:bg-neutral-200 h-10 px-4 py-2 cursor-pointer">
                    {isProcessing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    Browse Files
                    <input
                      type="file"
                      accept=".zip"
                      className="hidden"
                      onChange={handleZipUpload}
                      disabled={isProcessing}
                    />
                  </label>
                </div>
              )}

              {activeTab === "github" && (
                <div className="w-full text-center space-y-6">
                  <div className="mx-auto w-16 h-16 rounded-full bg-neutral-900 flex items-center justify-center border border-neutral-800">
                    <Github className="w-6 h-6 text-neutral-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium">Connect to GitHub</h3>
                    <p className="text-neutral-500 text-sm mt-2">
                      Authorize DiffHub to select and import repositories.
                    </p>
                  </div>
                  <Button
                    onClick={handleGitHubClick}
                    disabled={isProcessing}
                    className="bg-[#24292F] hover:bg-[#24292F]/90 text-white border-none"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Github className="w-4 h-4 mr-2" />
                    )}
                    Connect GitHub Account
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
