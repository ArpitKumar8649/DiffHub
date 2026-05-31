import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Github, Play, ArrowRight, Zap, Database, TrendingUp, Mail } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  const { user, signInDemo } = useAuth();
  const navigate = useNavigate();

  const handleDemoSignIn = async () => {
    try {
      await signInDemo();
      navigate({ to: "/import" });
    } catch (error) {
      console.error("Failed to sign in anonymously", error);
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
        <div className="flex items-center gap-4">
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
                onClick={handleDemoSignIn}
                className="border-neutral-800 hover:bg-neutral-900 text-neutral-300"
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
      <main className="flex flex-col items-center justify-center text-center px-4 relative pt-32 pb-24">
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

      {/* Metrics / Insights Section */}
      <section className="py-24 px-4 border-t border-neutral-900 bg-[#050505]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-light tracking-tight text-white mb-4">
              Engineered for Scale
            </h2>
            <p className="text-neutral-400 max-w-2xl mx-auto font-light">
              Experience unparalleled performance optimizations thanks to our custom data structures
              and algorithms.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-8 rounded-2xl bg-neutral-900/40 border border-neutral-800 flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center mb-6 text-blue-400">
                <Database className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-medium text-white mb-2">99% Storage Reduction</h3>
              <p className="text-neutral-400 text-sm font-light">
                Delta encoding ensures you only store what changes, compressing history efficiently.
              </p>
            </div>

            <div className="p-8 rounded-2xl bg-neutral-900/40 border border-neutral-800 flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center mb-6 text-emerald-400">
                <Zap className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-medium text-white mb-2">O(ND) Diff Performance</h3>
              <p className="text-neutral-400 text-sm font-light">
                Our custom Myers diff algorithm computes minimum edit scripts instantly in-browser.
              </p>
            </div>

            <div className="p-8 rounded-2xl bg-neutral-900/40 border border-neutral-800 flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center mb-6 text-purple-400">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-medium text-white mb-2">Automated GC</h3>
              <p className="text-neutral-400 text-sm font-light">
                BFS reachability analysis automatically prunes orphaned commits and blobs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-24 px-4 bg-black">
        <div className="max-w-2xl mx-auto text-center border border-neutral-800 rounded-3xl p-12 bg-neutral-900/20">
          <h2 className="text-3xl font-light text-white mb-4">Have questions?</h2>
          <p className="text-neutral-400 mb-8 font-light">
            We are always open to feedback, feature requests, or a quick chat about version control
            theory.
          </p>
          <a href="mailto:hello@diffhub.example.com">
            <Button className="rounded-full bg-white text-black hover:bg-neutral-200 h-12 px-8">
              <Mail className="w-4 h-4 mr-2" />
              Get in Touch
            </Button>
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-900/50 py-12 px-6 md:px-12 bg-[#050505]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 bg-neutral-800 rounded-sm rotate-45 flex items-center justify-center">
              <div className="w-2.5 h-2.5 bg-black rounded-sm -rotate-45" />
            </div>
            <span className="text-sm font-medium text-neutral-400 tracking-tight">DiffHub</span>
          </div>

          <div className="flex items-center gap-6 text-sm text-neutral-500">
            <a href="#" className="hover:text-white transition-colors">
              Documentation
            </a>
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
              <Github className="w-4 h-4" />
            </a>
          </div>
        </div>
        <div className="text-center mt-8 text-xs text-neutral-600">
          &copy; {new Date().getFullYear()} DiffHub. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
