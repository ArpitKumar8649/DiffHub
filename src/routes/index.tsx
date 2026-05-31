import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Github, Play } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  const { user, signInAnonymously } = useAuth();
  const navigate = useNavigate();

  const handleDemoMode = async () => {
    try {
      await signInAnonymously();
      navigate({ to: "/import" });
    } catch (err) {
      console.error("Demo login failed:", err);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans antialiased overflow-hidden selection:bg-neutral-800">
      {/* Navbar */}
      <nav className="flex items-center justify-between p-6 md:px-12 border-b border-neutral-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-white rounded-sm rotate-45 flex items-center justify-center">
            <div className="w-3 h-3 bg-black rounded-sm -rotate-45" />
          </div>
          <span className="text-xl tracking-tight font-medium">DiffHub</span>
        </div>
        <div className="flex gap-4">
          {user ? (
            <Link to="/import">
              <Button variant="default" className="bg-white text-black hover:bg-neutral-200">
                Go to Workspace
              </Button>
            </Link>
          ) : (
            <>
              <Button
                variant="outline"
                className="border-emerald-500 hover:bg-emerald-950 text-emerald-400"
                onClick={handleDemoMode}
              >
                Demo Mode
              </Button>
              <Link to="/login">
                <Button
                  variant="outline"
                  className="border-neutral-800 hover:bg-neutral-900 text-neutral-300"
                >
                  Sign In
                </Button>
              </Link>
            </>
          )}
        </div>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center text-center px-4 relative">
        {/* Subtle radial gradient background */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-neutral-900/20 via-black to-black -z-10 pointer-events-none" />

        <div className="max-w-3xl space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <div className="inline-flex items-center rounded-full border border-neutral-800 bg-neutral-900/30 px-3 py-1 text-sm text-neutral-400">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500 mr-2 animate-pulse" />
            v1.0 is now live
          </div>

          <h1 className="text-5xl md:text-7xl font-light tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-neutral-500">
            Version control,
            <br />
            reimagined.
          </h1>

          <p className="text-lg md:text-xl text-neutral-400 max-w-xl mx-auto font-light leading-relaxed">
            A pure, scratch-built version control engine right in your browser. Experience O(ND)
            diffs, Merkle tree commits, and real DAG traversal in a frictionless UI.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
            <Link to={user ? "/import" : "/login"} className="w-full sm:w-auto">
              <Button
                size="lg"
                className="w-full sm:w-auto rounded-full bg-white text-black hover:bg-neutral-200 h-12 px-8 text-base"
              >
                Start Building
                <Play className="ml-2 w-4 h-4 fill-current" />
              </Button>
            </Link>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto"
            >
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto rounded-full border-neutral-800 bg-black hover:bg-neutral-900 text-neutral-300 h-12 px-8 text-base"
              >
                <Github className="mr-2 w-4 h-4" />
                View Source
              </Button>
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
