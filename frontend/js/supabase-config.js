/**
 * Srinivasa Textiles - Cloud & Backend Deployment Configuration
 * Centralized configuration for Supabase Database and Vercel Serverless Backend.
 */

// 1. SUPABASE DATABASE CONFIGURATION
// Paste your Anon / Publishable key from:
// https://supabase.com/dashboard/project/eddggjldqictvgncrlkl/settings/api-keys
window.SUPABASE_CONFIG = {
  // Your Supabase Project URL
  SUPABASE_URL: "https://eddggjldqictvgncrlkl.supabase.co",

  // Replace with Project "eddggjldqictvgncrlkl" Public Anonymous / Publishable API Key
  SUPABASE_ANON_KEY: "sb_publishable_qxYyyO7-Nq2n1FOtSxMsug_oeWDzB3F"
};

// 2. VERCEL BACKEND API URL CONFIGURATION
// Automatically connects to local backend when developing, or to Vercel when deployed on GitHub Pages.
(function () {
  const isLocal = typeof window !== "undefined" && window.location && (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.protocol === "file:"
  );

  // Set your Vercel URL below (e.g. "https://your-project.vercel.app/api")
  const VERCEL_API_URL = "https://srinivasa-textiles-eight.vercel.app/api";

  window.SRINIVASA_API_BASE = isLocal ? "http://localhost:5500/api" : VERCEL_API_URL;
  window.API_BASE_URL = window.SRINIVASA_API_BASE;
})();
