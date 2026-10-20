"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRoundIcon, PencilIcon, UserCheckIcon, UserPlusIcon, UserXIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import {
  Controller,
  useForm,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { toast } from "sonner";
import { applyFieldErrors, TextField } from "@/components/form/fields";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AppLocale } from "@/i18n/routing";
import type { ActionResult } from "@/lib/action-result";
import { formatDate } from "@/lib/format/date";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { cn } from "@/lib/utils";
import { createUser, setUserActive, setUserPassword, updateUser } from "../actions";
import type { UserRow } from "../queries";
import {
  createUserSchema,
  ROLES,
  setPasswordSchema,
  updateUserSchema,
  type CreateUserInput,
  type CreateUserValues,
  type SetPasswordInput,
  type UpdateUserInput,
  type UpdateUserValues,
} from "../schema";

type Dialogs =
  | { kind: "create" }
  | { kind: "edit"; user: UserRow }
  | { kind: "password"; user: UserRow }
  | { kind: "deactivate"; user: UserRow }
  | null;

function useErrorText() {
  const t = useTranslations("settings.users.errors");
  const errorMessage = useActionErrorMessage();
  return (error: string) => errorMessage(error, { lastOwner: t("lastOwner"), self: t("self") });
}

/** Owner-only user management: add, edit name/role, set a new password, deactivate/reactivate. */
export function UsersTable({ users, currentUserId }: { users: UserRow[]; currentUserId: string }) {
  const t = useTranslations("settings.users");
  const locale = useLocale() as AppLocale;
  const errorText = useErrorText();
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [isPending, startTransition] = useTransition();
  const close = () => setDialog(null);

  function setActive(user: UserRow, active: boolean) {
    startTransition(async () => {
      const result = await setUserActive({ user_id: user.id, active });
      if (!result.ok) toast.error(errorText(result.error));
      else toast.success(t(active ? "activate.done" : "deactivate.done"));
      close();
    });
  }

  return (
    <div className="grid gap-4">
      <div>
        <Button onClick={() => setDialog({ kind: "create" })}>
          <UserPlusIcon data-icon="inline-start" aria-hidden />
          {t("add")}
        </Button>
      </div>
      <div className="-mx-5">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-5">{t("columns.name")}</TableHead>
              <TableHead>{t("columns.role")}</TableHead>
              <TableHead>{t("columns.status")}</TableHead>
              <TableHead className="hidden xl:table-cell">{t("columns.lastSignIn")}</TableHead>
              <TableHead className="px-5 text-right">{t("columns.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => {
              const isSelf = user.id === currentUserId;
              return (
                <TableRow key={user.id} className={cn(!user.is_active && "text-muted-foreground")}>
                  <TableCell className="px-5">
                    <div className="font-medium">
                      {user.display_name}{" "}
                      {isSelf && (
                        <span className="font-normal text-muted-foreground">{t("you")}</span>
                      )}
                    </div>
                    <div className="font-mono text-sm text-muted-foreground">{user.username}</div>
                  </TableCell>
                  <TableCell>{t(`roles.${user.role}`)}</TableCell>
                  <TableCell>
                    <Badge variant={user.is_active ? "secondary" : "outline"}>
                      {t(user.is_active ? "active" : "inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap xl:table-cell">
                    {user.last_sign_in_at
                      ? formatDate(user.last_sign_in_at, locale, "dateTime")
                      : t("never")}
                  </TableCell>
                  <TableCell className="px-5">
                    <div className="flex flex-wrap justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDialog({ kind: "edit", user })}
                      >
                        <PencilIcon data-icon="inline-start" aria-hidden />
                        {t("edit.button")}
                        <span className="sr-only">{user.display_name}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDialog({ kind: "password", user })}
                      >
                        <KeyRoundIcon data-icon="inline-start" aria-hidden />
                        {t("password.button")}
                        <span className="sr-only">{user.display_name}</span>
                      </Button>
                      {user.is_active ? (
                        !isSelf && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-red-50"
                            onClick={() => setDialog({ kind: "deactivate", user })}
                          >
                            <UserXIcon data-icon="inline-start" aria-hidden />
                            {t("deactivate.button")}
                            <span className="sr-only">{user.display_name}</span>
                          </Button>
                        )
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setActive(user, true)}
                          disabled={isPending}
                        >
                          <UserCheckIcon data-icon="inline-start" aria-hidden />
                          {t("activate.button")}
                          <span className="sr-only">{user.display_name}</span>
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {dialog?.kind === "create" && <CreateUserDialog onClose={close} />}
      {dialog?.kind === "edit" && <EditUserDialog user={dialog.user} onClose={close} />}
      {dialog?.kind === "password" && <PasswordDialog user={dialog.user} onClose={close} />}
      <AlertDialog open={dialog?.kind === "deactivate"} onOpenChange={(open) => !open && close()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("deactivate.title", {
                name: dialog?.kind === "deactivate" ? dialog.user.display_name : "",
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("deactivate.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>
              <CancelLabel />
            </AlertDialogCancel>
            <Button
              className="bg-destructive text-white hover:bg-red-800"
              disabled={isPending}
              onClick={() => dialog?.kind === "deactivate" && setActive(dialog.user, false)}
            >
              {t("deactivate.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CancelLabel() {
  const t = useTranslations("common");
  return <>{t("cancel")}</>;
}

function RoleField<T extends FieldValues, TOut extends FieldValues>({
  control,
  name,
}: {
  control: Control<T, unknown, TOut>;
  name: FieldPath<T>;
}) {
  const t = useTranslations("settings.users");
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field>
          <FieldLabel htmlFor={id}>{t("fields.role")}</FieldLabel>
          <select
            {...field}
            id={id}
            aria-describedby={`${id}-hint`}
            className="h-10 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {t(`roles.${role}`)}
              </option>
            ))}
          </select>
          <FieldDescription id={`${id}-hint`}>{t("hints.role")}</FieldDescription>
        </Field>
      )}
    />
  );
}

/** Shared dialog shell: submits a form through a Server Action and closes on success. */
function FormDialog({
  title,
  description,
  submitLabel,
  onClose,
  onSubmit,
  isPending,
  children,
}: {
  title: string;
  description?: string;
  submitLabel: string;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
  isPending: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("common");
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && (
            <DialogDescription className="text-base">{description}</DialogDescription>
          )}
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-5">
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? t("saving") : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function useSubmit<TIn extends FieldValues, TOut extends FieldValues>(
  form: ReturnType<typeof useForm<TIn, unknown, TOut>>,
  action: (values: TIn) => Promise<ActionResult<unknown>>,
  success: string | ((values: TIn) => string),
  onClose: () => void,
) {
  const errorText = useErrorText();
  const [isPending, startTransition] = useTransition();
  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result = await action(values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid") toast.error(errorText(result.error));
        return;
      }
      toast.success(typeof success === "function" ? success(values) : success);
      onClose();
    });
  });
  return { onSubmit, isPending };
}

function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("settings.users");
  const form = useForm<CreateUserInput, unknown, CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { username: "", display_name: "", password: "", role: "staff" },
  });
  const { onSubmit, isPending } = useSubmit(
    form,
    createUser,
    (values) => t("create.created", { username: values.username.trim().toLowerCase() }),
    onClose,
  );
  return (
    <FormDialog
      title={t("create.title")}
      submitLabel={t("create.submit")}
      onClose={onClose}
      onSubmit={onSubmit}
      isPending={isPending}
    >
      <TextField
        control={form.control}
        name="display_name"
        label={t("fields.displayName")}
        required
        maxLength={100}
        autoComplete="off"
      />
      <TextField
        control={form.control}
        name="username"
        label={t("fields.username")}
        description={t("hints.username")}
        required
        maxLength={32}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
      />
      <TextField
        control={form.control}
        name="password"
        label={t("fields.password")}
        description={t("hints.password")}
        required
        type="text"
        maxLength={72}
        autoComplete="new-password"
        spellCheck={false}
      />
      <RoleField control={form.control} name="role" />
    </FormDialog>
  );
}

function EditUserDialog({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const t = useTranslations("settings.users");
  const form = useForm<UpdateUserInput, unknown, UpdateUserValues>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { user_id: user.id, display_name: user.display_name, role: user.role },
  });
  const { onSubmit, isPending } = useSubmit(form, updateUser, t("edit.saved"), onClose);
  return (
    <FormDialog
      title={t("edit.title", { username: user.username })}
      submitLabel={t("edit.button")}
      onClose={onClose}
      onSubmit={onSubmit}
      isPending={isPending}
    >
      <TextField
        control={form.control}
        name="display_name"
        label={t("fields.displayName")}
        required
        maxLength={100}
        autoComplete="off"
      />
      <RoleField control={form.control} name="role" />
    </FormDialog>
  );
}

function PasswordDialog({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const t = useTranslations("settings.users");
  const form = useForm<SetPasswordInput>({
    resolver: zodResolver(setPasswordSchema),
    defaultValues: { user_id: user.id, password: "" },
  });
  const { onSubmit, isPending } = useSubmit(form, setUserPassword, t("password.saved"), onClose);
  return (
    <FormDialog
      title={t("password.title", { username: user.username })}
      description={t("password.description")}
      submitLabel={t("password.button")}
      onClose={onClose}
      onSubmit={onSubmit}
      isPending={isPending}
    >
      <TextField
        control={form.control}
        name="password"
        label={t("fields.newPassword")}
        description={t("hints.password")}
        required
        type="text"
        maxLength={72}
        autoComplete="new-password"
        spellCheck={false}
      />
    </FormDialog>
  );
}
