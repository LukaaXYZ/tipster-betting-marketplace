import type { Express } from "express";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";
import { registerSchema, loginSchema } from "@shared/schema";
import bcrypt from "bcrypt";

const SALT_ROUNDS = 12;

// Register auth-specific routes
export function registerAuthRoutes(app: Express): void {
  // Get current authenticated user (works for both Replit Auth and custom auth)
  app.get("/api/auth/user", async (req: any, res) => {
    try {
      // Check for custom auth session first
      if (req.session?.userId) {
        const user = await authStorage.getUser(req.session.userId);
        if (user) {
          return res.json(user);
        }
      }
      
      // Fall back to Replit Auth
      if (req.user?.claims?.sub) {
        const userId = req.user.claims.sub;
        const user = await authStorage.getUser(userId);
        return res.json(user);
      }
      
      return res.status(401).json({ message: "Not authenticated" });
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Custom auth: Register
  app.post("/api/auth/register", async (req, res) => {
    try {
      const result = registerSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ 
          message: "Validation failed", 
          errors: result.error.flatten().fieldErrors 
        });
      }

      const { email, username, password, dateOfBirth } = result.data;

      // Check if email already exists
      const existingEmail = await authStorage.getUserByEmail(email);
      if (existingEmail) {
        return res.status(400).json({ message: "Email already registered" });
      }

      // Check if username already exists
      const existingUsername = await authStorage.getUserByUsername(username);
      if (existingUsername) {
        return res.status(400).json({ message: "Username already taken" });
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

      // Create user
      const user = await authStorage.createUser({
        email,
        username,
        passwordHash,
        dateOfBirth,
      });

      // Regenerate session to prevent session fixation
      req.session.regenerate((err: any) => {
        if (err) {
          console.error("Session regeneration error:", err);
          return res.status(500).json({ message: "Failed to create session" });
        }
        
        (req.session as any).userId = user.id;
        req.session.save((saveErr: any) => {
          if (saveErr) {
            console.error("Session save error:", saveErr);
            return res.status(500).json({ message: "Failed to save session" });
          }
          
          res.status(201).json({ 
            message: "Account created successfully",
            user: { id: user.id, email: user.email, username: user.username }
          });
        });
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Failed to create account" });
    }
  });

  // Custom auth: Login
  app.post("/api/auth/login", async (req, res) => {
    try {
      const result = loginSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ 
          message: "Validation failed", 
          errors: result.error.flatten().fieldErrors 
        });
      }

      const { emailOrUsername, password } = result.data;

      // Find user by email or username
      let user = await authStorage.getUserByEmail(emailOrUsername.toLowerCase());
      if (!user) {
        user = await authStorage.getUserByUsername(emailOrUsername);
      }

      if (!user || !user.passwordHash) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Verify password
      const isValid = await bcrypt.compare(password, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Regenerate session to prevent session fixation
      req.session.regenerate((err: any) => {
        if (err) {
          console.error("Session regeneration error:", err);
          return res.status(500).json({ message: "Failed to create session" });
        }
        
        (req.session as any).userId = user.id;
        req.session.save((saveErr: any) => {
          if (saveErr) {
            console.error("Session save error:", saveErr);
            return res.status(500).json({ message: "Failed to save session" });
          }
          
          res.json({ 
            message: "Login successful",
            user: { id: user.id, email: user.email, username: user.username }
          });
        });
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Failed to log in" });
    }
  });

  // Custom auth: Logout
  app.post("/api/auth/logout", (req: any, res) => {
    // Also handle Replit Auth logout if present
    const handleLogout = () => {
      if (req.user) {
        req.logout(() => {});
      }
    };
    
    // Destroy the session completely
    req.session.destroy((err: any) => {
      if (err) {
        console.error("Session destruction error:", err);
        // Still try to logout Replit Auth
        handleLogout();
        return res.status(500).json({ message: "Failed to log out" });
      }
      
      handleLogout();
      res.clearCookie('connect.sid');
      res.json({ message: "Logged out successfully" });
    });
  });
}
