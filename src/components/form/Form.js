"use client";

import { useActionState, useState, useCallback } from "react";
import Link from "next/link";

import { validateFormInput } from "@/lib/security";

import FormSubmit from "./FormSubmit";
import styles from "./Form.module.css";

const initialState = {
  message: null,
  type: null,
  fieldErrors: null,
};

// Individual form field renderer
function FormField({
  element,
  fieldErrors,
  showPassword,
  setShowPassword,
  capsLock,
  handleKeyDown,
  validationRules,
  formElements,
}) {
  if (element.type === "textarea") {
    return (
      <div key={element.id} className={styles.formGroup}>
        <label htmlFor={element.id}>{element.title}</label>
        <textarea
          id={element.id}
          name={element.name}
          placeholder={element.placeholder ?? ""}
          required={element.required ?? true}
          rows={element.rows ?? 5}
          maxLength={element.maxLength}
          className={
            fieldErrors[element.name] ? styles.error : ""
          }
          onBlur={() => {
            const values = {};
            formElements.forEach((el) => {
              values[el.name] =
                document.getElementById(el.id)?.value || "";
            });
            validateFormInput(values, validationRules);
          }}
        />
        {fieldErrors[element.name] && (
          <p className={styles.fieldError}>
            {fieldErrors[element.name][0]}
          </p>
        )}
      </div>
    );
  }

  if (element.type === "select") {
    return (
      <div key={element.id} className={styles.formGroup}>
        <label htmlFor={element.id}>{element.title}</label>
        <select
          id={element.id}
          name={element.name}
          required={element.required ?? true}
          defaultValue=""
          className={
            fieldErrors[element.name] ? styles.error : ""
          }
          onBlur={() => {
            const values = {};
            formElements.forEach((el) => {
              values[el.name] =
                document.getElementById(el.id)?.value || "";
            });
            validateFormInput(values, validationRules);
          }}
        >
          <option value="" disabled>
            {element.placeholder ?? "Select an option"}
          </option>
          {element.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {fieldErrors[element.name] && (
          <p className={styles.fieldError}>
            {fieldErrors[element.name][0]}
          </p>
        )}
      </div>
    );
  }

  return (
    <div key={element.id} className={styles.formGroup}>
      <label htmlFor={element.id}>{element.title}</label>
      <>
        <input
          type={
            element.type === "password" && !showPassword
              ? "password"
              : element.type
          }
          id={element.id}
          name={element.name}
          placeholder={element.placeholder ?? ""}
          autoComplete={element.autoComplete}
          required={element.required ?? true}
          maxLength={element.maxLength}
          className={
            fieldErrors[element.name] ? styles.error : ""
          }
          onKeyDown={
            element.type === "password" ? handleKeyDown : undefined
          }
          onBlur={() => {
            const values = {};
            formElements.forEach((el) => {
              values[el.name] =
                document.getElementById(el.id)?.value || "";
            });
            validateFormInput(values, validationRules);
          }}
        />
        {element.type === "password" && (
          <>
            <button
              type="button"
              onClick={setShowPassword}
              aria-label={
                showPassword ? "Hide password" : "Show password"
              }
              className={styles.passwordToggle}
            >
              {showPassword ? "🙈" : "👁️"}
            </button>
            {capsLock && (
              <p className={styles.capsLockWarning}>
                ⚠ Caps Lock is on
              </p>
            )}
          </>
        )}
        {fieldErrors[element.name] && (
          <p className={styles.fieldError}>
            {fieldErrors[element.name][0]}
          </p>
        )}
      </>
    </div>
  );
}

export default function Form({
  headerTitle,
  headerMessage,
  action,
  formElements,
  submitMessage,
  footerText,
  footerHref,
  footerLabel,
  wide = false,
  validationRules = {},
}) {
  const [state, formAction] = useActionState(action, initialState);
  const [capsLock, setCapsLock] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const handleKeyDown = (event) => {
    setCapsLock(event.getModifierState("CapsLock"));
  };

  // Validate form before submission
  const validateForm = useCallback(
    (formData) => {
      const values = {};
      formElements.forEach((el) => {
        const val = formData?.get(el.name);
        values[el.name] = val || "";
      });

      const { isValid, errors } = validateFormInput(values, validationRules);
      setFieldErrors(errors || {});
      return isValid;
    },
    [formElements, validationRules]
  );

  // Wrap formAction to add validation
  const validatedFormAction = useCallback(
    async (prevState, formData) => {
      const isValid = validateForm(formData);
      if (!isValid) {
        return prevState;
      }
      return formAction(prevState, formData);
    },
    [formAction, validateForm]
  );

  return (
    <main className={styles.formPage}>
      <section
        className={`${styles.formCard} ${wide ? styles.formCardWide : ""}`}
      >
        <header className={styles.formHeader}>
          <h1>{headerTitle}</h1>
          {headerMessage && <p>{headerMessage}</p>}
        </header>

        <form action={validatedFormAction} className={styles.form}>
          <div className={styles.formFields}>
            {formElements.map((element) => (
              <FormField
                key={element.id}
                element={element}
                fieldErrors={fieldErrors}
                showPassword={showPassword}
                setShowPassword={setShowPassword}
                capsLock={capsLock}
                handleKeyDown={handleKeyDown}
                validationRules={validationRules}
                formElements={formElements}
              />
            ))}
          </div>

          {state.message && (
            <p
              className={`${styles.formMessage} ${
                state.type === "error"
                  ? styles.errorMessage
                  : styles.successMessage
              }`}
              role={state.type === "error" ? "alert" : "status"}
            >
              {state.message}
            </p>
          )}

          <FormSubmit message={submitMessage} />
        </form>

        {footerText && footerHref && (
          <p className={styles.formFooter}>
            {footerText} <Link href={footerHref}>{footerLabel}</Link>
          </p>
        )}
      </section>
    </main>
  );
}
