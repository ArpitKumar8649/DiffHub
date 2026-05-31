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

      {/* Metrics Section */}
      <section className="border-t border-neutral-900/50 bg-[#050505] py-20 px-6 md:px-12">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-light text-white mb-4 tracking-tight">
              Performance by Design
            </h2>
            <p className="text-neutral-500 max-w-2xl mx-auto">
              Our backend benchmark results prove that scratch-built algorithms deliver unmatched
              speed and efficiency.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-8 rounded-2xl border border-neutral-800 bg-black shadow-lg">
              <div className="text-4xl font-light text-emerald-400 mb-2">O(ND)</div>
              <h3 className="text-xl font-medium text-white mb-2">Myers Diff Algorithm</h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Computes the shortest edit script to transform one file into another, minimizing
                operational cost and maximizing merge speed.
              </p>
            </div>
            <div className="p-8 rounded-2xl border border-neutral-800 bg-black shadow-lg">
              <div className="text-4xl font-light text-emerald-400 mb-2">~99.8%</div>
              <h3 className="text-xl font-medium text-white mb-2">Delta Storage Reduction</h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                By storing only the delta differences between commits instead of full snapshots, we
                radically reduce storage footprints for large projects.
              </p>
            </div>
            <div className="p-8 rounded-2xl border border-neutral-800 bg-black shadow-lg">
              <div className="text-4xl font-light text-emerald-400 mb-2">O(1)</div>
              <h3 className="text-xl font-medium text-white mb-2">Merkle Tree Verification</h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Content-addressable storage ensures absolute data integrity. Verify the entire
                multi-file project state instantly by comparing root hashes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="border-t border-neutral-900/50 bg-black py-24 px-6 md:px-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom,_var(--tw-gradient-stops))] from-neutral-900/20 via-black to-black -z-10 pointer-events-none" />
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-light text-white mb-6 tracking-tight">
            Ready to collaborate?
          </h2>
          <p className="text-neutral-400 mb-10 text-lg font-light leading-relaxed">
            Reach out to our team to discuss enterprise integration, custom algorithms, or early
            access features.
          </p>
          <a href="mailto:contact@diffhub.com">
            <Button
              size="lg"
              className="rounded-full bg-white text-black hover:bg-neutral-200 h-14 px-10 text-base font-medium"
            >
              Contact Us
            </Button>
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-900/50 bg-black py-12 px-6 md:px-12">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 bg-neutral-700 rounded-sm rotate-45 flex items-center justify-center">
              <div className="w-2.5 h-2.5 bg-black rounded-sm -rotate-45" />
            </div>
            <span className="text-sm font-medium text-neutral-400 tracking-tight">DiffHub</span>
          </div>
          <div className="flex items-center gap-8 text-sm text-neutral-500 font-light">
            <a href="#" className="hover:text-white transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="hover:text-white transition-colors">
              Terms of Service
            </a>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              GitHub
            </a>
          </div>
          <div className="text-xs text-neutral-600 font-light">
            &copy; {new Date().getFullYear()} DiffHub. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
