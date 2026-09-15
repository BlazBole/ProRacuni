export type ActionState = {
  message?: string;
  success?: boolean;
  fieldErrors?: Record<string, string[]>;
};

export const initialActionState: ActionState = {};
