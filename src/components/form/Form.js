"use client";

import { useActionState } from "react";
import Link from "next/link";

import FormSubmit from "./FormSubmit";
import styles from "./Form.module.css";

const initialState = {
  message: null,
  type: null,
};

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
}) {
  const [state, formAction] = useActionState(action, initialState);

  return (
    <main className={styles.formPage}>
      <section
        className={`${styles.formCard} ${wide ? styles.formCardWide : ""}`}
      >
        <header className={styles.formHeader}>
          <h1>{headerTitle}</h1>
          {headerMessage && <p>{headerMessage}</p>}
        </header>

        <form action={formAction} className={styles.form}>
          <div className={styles.formFields}>
            {formElements.map((element) => (
              <div key={element.id} className={styles.formGroup}>
                <label htmlFor={element.id}>{element.title}</label>

                {element.type === "textarea" ? (
                  <textarea
                    id={element.id}
                    name={element.name}
                    placeholder={element.placeholder ?? ""}
                    required={element.required ?? true}
                    rows={element.rows ?? 5}
                    maxLength={element.maxLength}
                  />
                ) : element.type === "select" ? (
                  <select
                    id={element.id}
                    name={element.name}
                    required={element.required ?? true}
                    defaultValue=""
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
                ) : (
                  <input
                    type={element.type}
                    id={element.id}
                    name={element.name}
                    placeholder={element.placeholder ?? ""}
                    autoComplete={element.autoComplete}
                    required={element.required ?? true}
                    maxLength={element.maxLength}
                  />
                )}
              </div>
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
