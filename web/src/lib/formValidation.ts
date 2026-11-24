import { useCallback, useRef, useState, type FormEvent } from "react";

type ValidatableControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export interface FieldValidationRule {
  requiredMessage?: string;
  validate?: (value: string, control: ValidatableControl) => string | null;
}

export type FieldValidationRules<Field extends string> = Record<Field, FieldValidationRule>;
type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

function isValidatableControl(target: EventTarget | null): target is ValidatableControl {
  return target instanceof HTMLInputElement
    || target instanceof HTMLTextAreaElement
    || target instanceof HTMLSelectElement;
}

export function useFieldValidation<Field extends string>(rules: FieldValidationRules<Field>) {
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const interacted = useRef(new Set<Field>());
  const pendingInvalidFocus = useRef<ValidatableControl | null>(null);

  const fieldFor = useCallback((control: ValidatableControl): Field | null => {
    const name = control.name as Field;
    return Object.prototype.hasOwnProperty.call(rules, name) ? name : null;
  }, [rules]);

  const synchronizeCustomValidity = useCallback((field: Field, control: ValidatableControl) => {
    const message = rules[field].validate?.(control.value, control) ?? null;
    control.setCustomValidity(message ?? "");
  }, [rules]);

  const messageFor = useCallback((field: Field, control: ValidatableControl) => {
    if (control.validity.valueMissing && rules[field].requiredMessage) {
      return rules[field].requiredMessage;
    }
    return control.validationMessage || "Check this field and try again.";
  }, [rules]);

  const setFieldError = useCallback((field: Field, message: string | null) => {
    setErrors((current) => {
      if (message) {
        if (current[field] === message) return current;
        return { ...current, [field]: message };
      }
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }, []);

  const handleInput = useCallback((event: FormEvent<HTMLFormElement>) => {
    if (!isValidatableControl(event.target)) return;
    const field = fieldFor(event.target);
    if (!field) return;
    interacted.current.add(field);
    synchronizeCustomValidity(field, event.target);
    if (errors[field] && event.target.validity.valid) setFieldError(field, null);
  }, [errors, fieldFor, setFieldError, synchronizeCustomValidity]);

  const handleBlur = useCallback((event: FormEvent<HTMLFormElement>) => {
    if (!isValidatableControl(event.target)) return;
    const field = fieldFor(event.target);
    if (!field || !interacted.current.has(field)) return;
    synchronizeCustomValidity(field, event.target);
    setFieldError(field, event.target.validity.valid ? null : messageFor(field, event.target));
  }, [fieldFor, messageFor, setFieldError, synchronizeCustomValidity]);

  const handleInvalid = useCallback((event: FormEvent<HTMLFormElement>) => {
    if (!isValidatableControl(event.target)) return;
    const field = fieldFor(event.target);
    if (!field) return;
    interacted.current.add(field);
    synchronizeCustomValidity(field, event.target);
    setFieldError(field, messageFor(field, event.target));
    if (!pendingInvalidFocus.current) {
      pendingInvalidFocus.current = event.target;
      queueMicrotask(() => {
        pendingInvalidFocus.current?.focus();
        pendingInvalidFocus.current = null;
      });
    }
  }, [fieldFor, messageFor, setFieldError, synchronizeCustomValidity]);

  const validateForm = useCallback((form: HTMLFormElement) => {
    const nextErrors: FieldErrors<Field> = {};
    let firstInvalid: ValidatableControl | null = null;

    for (const element of Array.from(form.elements)) {
      if (!isValidatableControl(element)) continue;
      const field = fieldFor(element);
      if (!field) continue;
      interacted.current.add(field);
      synchronizeCustomValidity(field, element);
      if (!element.validity.valid) {
        nextErrors[field] = messageFor(field, element);
        firstInvalid ??= element;
      }
    }

    setErrors(nextErrors);
    firstInvalid?.focus();
    return firstInvalid === null;
  }, [fieldFor, messageFor, synchronizeCustomValidity]);

  const revalidateControl = useCallback((control: ValidatableControl, revealError?: boolean) => {
    const field = fieldFor(control);
    if (!field) return true;

    synchronizeCustomValidity(field, control);
    const isValid = control.validity.valid;
    const shouldReveal = revealError ?? interacted.current.has(field);

    if (isValid) {
      setFieldError(field, null);
    } else if (shouldReveal) {
      setFieldError(field, messageFor(field, control));
    }

    return isValid;
  }, [fieldFor, messageFor, setFieldError, synchronizeCustomValidity]);

  const resetValidation = useCallback(() => {
    interacted.current.clear();
    pendingInvalidFocus.current = null;
    setErrors({});
  }, []);

  const fieldProps = useCallback((field: Field, errorID: string, descriptionID?: string) => ({
    name: field,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": [descriptionID, errors[field] ? errorID : undefined].filter(Boolean).join(" ") || undefined,
  }), [errors]);

  return {
    errors,
    fieldProps,
    formProps: {
      onInput: handleInput,
      onBlurCapture: handleBlur,
      onInvalidCapture: handleInvalid,
    },
    resetValidation,
    revalidateControl,
    validateForm,
  };
}
