import * as z from "zod"

/**
 * Copied word for word from CPoooo/typesafe-todo-api, apart from `export`.
 * SOURCE.json says which commit and lines. Don't edit: a test compares this with the original.
 */

export const CreateTodoPayload = z.object({
  title: z.string().trim().min(1),
});

export const UpdateTodoPayload = z.object({
  title: z.string().trim().min(1).optional(),
  completed: z.boolean().optional(),
}).refine((data) => data.title !== undefined || data.completed !== undefined, {
  message: "At least one field (title or completed) must be provided",
});

export const LoginPayload = z.object({
  email: z.email().trim(),
  password: z.string().trim(),
});

export const RegisterPayload = z.object({
  email: z.email().trim(),
  name: z.string().trim(),
  password: z.string().trim(),
});
