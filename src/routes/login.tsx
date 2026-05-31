import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/login")({
  component: Login,
});

function Login() {
  const { user, signInWithGoogle, loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      navigate({ to: "/import" });
    }
  }, [user, navigate]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to sign in");
      }

      // Store the token and user data in context
      loginWithToken(data.token, data.user);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 font-sans antialiased">
      <div className="max-w-md w-full border border-neutral-800 p-8 rounded-xl bg-[#0A0A0A] shadow-2xl">
        <h1 className="text-3xl font-light text-white mb-8 text-center tracking-tight">
          Welcome to DiffHub
        </h1>
        {error && <p className="text-red-500 mb-4 text-sm text-center">{error}</p>}
        <form onSubmit={handleEmailLogin} className="flex flex-col gap-4">
          <input
            type="email"
            placeholder="Email Address"
            className="bg-transparent border border-neutral-800 text-white px-4 py-3 rounded-md focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            className="bg-transparent border border-neutral-800 text-white px-4 py-3 rounded-md focus:outline-none focus:border-neutral-500 transition-colors placeholder:text-neutral-600"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button
            type="submit"
            variant="default"
            className="mt-4 h-12 bg-white text-black hover:bg-neutral-200 font-medium text-base"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In with Email"}
          </Button>
        </form>

        <div className="mt-4 text-center text-sm text-neutral-500">
          Don't have an account?{" "}
          <Link to="/signup" className="text-white hover:underline">
            Sign Up
          </Link>
        </div>

        <div className="mt-8 relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-neutral-800"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-[#0A0A0A] text-neutral-500">or continue with</span>
          </div>
        </div>
        <div className="mt-8 flex flex-col gap-4 items-center">
          <Button
            variant="outline"
            onClick={signInWithGoogle}
            className="w-full h-12 border-neutral-800 text-white hover:bg-neutral-900 font-medium text-base"
          >
            Google
          </Button>
        </div>
      </div>
    </div>
  );
}
