import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const DeleteInput = z.object({ userId: z.string().uuid() });

export const deleteUserById = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => DeleteInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId: callerId } = context;

    // 1. Verify the caller is an admin
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: callerId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: admin role required");

    // 2. Prevent self-deletion
    if (data.userId === callerId) {
      throw new Error("Cannot delete your own account");
    }

    // Storage removal and auth-user deletion need the service role; the
    // caller's JWT client cannot do either (storage RLS only lets owners
    // delete their own folder, and auth.admin requires the service key).
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 3. Best-effort: delete uploaded files from storage
    const { data: userSubmissions } = await supabaseAdmin
      .from("submissions")
      .select("attachment_paths")
      .eq("user_id", data.userId);

    if (userSubmissions) {
      const allPaths = userSubmissions
        .flatMap((s: { attachment_paths: string[] | null }) => s.attachment_paths ?? [])
        .filter(Boolean);
      if (allPaths.length > 0) {
        const { error: storageError } = await supabaseAdmin.storage
          .from("submissions")
          .remove(allPaths);
        if (storageError) console.warn("Storage cleanup warning:", storageError.message);
      }
    }

    // 4. Delete the auth user. profiles.id references auth.users ON DELETE
    //    CASCADE, so this also removes the profile, submissions and roles.
    const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (authDeleteError && !/not found/i.test(authDeleteError.message)) {
      throw new Error(authDeleteError.message);
    }

    // 5. Make sure the profile row is gone even if the auth user was already missing.
    const { error: profileDeleteError } = await supabaseAdmin
      .from("profiles")
      .delete()
      .eq("id", data.userId);
    if (profileDeleteError) throw new Error(profileDeleteError.message);

    return { success: true, deletedUserId: data.userId };
  });
