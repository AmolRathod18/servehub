import { passwordResetService, resetMailConfig } from "../services/passwordResetService.js";

const message = "If an eligible account uses that email, you’ll receive a reset link. Check your spam folder too.";

export function createPasswordResetController({
  service = passwordResetService,
  getConfig = resetMailConfig,
  reportMailFailure = () => console.warn("ServeHub password reset delivery failed"),
  maxMailJobs = 12
} = {}) {
  let inFlight = 0;
  return {
    forgotPassword(req, res) {
      const config = getConfig();
      if (!config || inFlight >= maxMailJobs) {
        return res.status(503).json({ message: "Password reset email is temporarily unavailable. Please try again later." });
      }
      const email = req.body.email;
      inFlight++;
      // Give the same response before checking the account or contacting the mail provider.
      res.status(202).json({ message });
      setImmediate(async () => {
        try { await service.issue(email, config); }
        catch { reportMailFailure(); }
        finally { inFlight--; }
      });
    },
    async resetPassword(req, res, next) {
      try {
        const result = await service.reset(req.body.token, req.body.password);
        if (!result.success) return res.status(400).json({ message: result.message });
        return res.json({ message: "Password updated. Sign in with your new password." });
      } catch (error) {
        // Avoid forwarding database errors that could contain reset credentials.
        const safeError = new Error("Couldn’t update your password. Please try again.");
        safeError.status = 503;
        next(safeError);
      }
    }
  };
}

export const { forgotPassword, resetPassword } = createPasswordResetController();
