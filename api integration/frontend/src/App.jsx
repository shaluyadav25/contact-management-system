import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { useDispatch } from "react-redux";
import * as yup from "yup";

import {
  contactApi,
  useCreateContactMutation,
  useDeleteContactMutation,
  useGetContactsQuery,
  useUpdateContactMutation,
} from "./services/contactApi";

const emptyContact = { name: "", email: "", company: "", phone: "" };

const schema = yup.object({
  name: yup
    .string()
    .trim()
    .required("Enter a name")
    .min(2, "Use at least 2 characters")
    .max(80, "Name must be 80 characters or fewer"),
  email: yup
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(254, "Email must be 254 characters or fewer"),
  company: yup.string().trim().max(100, "Company name is too long"),
  phone: yup.string().trim().max(32, "Phone number is too long"),
});

function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(import.meta.env.DEV);
  const [isCheckingSession, setIsCheckingSession] = useState(!import.meta.env.DEV);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const dialogRef = useRef(null);
  const dispatch = useDispatch();

  const {
    data: contacts = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useGetContactsQuery(undefined, { skip: !isAuthenticated });

  const [createContact, { isLoading: creating }] = useCreateContactMutation();
  const [updateContact, { isLoading: updating }] = useUpdateContactMutation();
  const [deleteContact] = useDeleteContactMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: emptyContact,
  });

  useEffect(() => {
    if (import.meta.env.DEV) return undefined;

    let active = true;
    fetch("/api/auth/session")
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(result.message || "Could not verify access.");
        }
        if (active) setIsAuthenticated(result.authenticated);
      })
      .catch((requestError) => {
        if (active) setAuthError(requestError.message);
      })
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isFormOpen && !dialog.open) dialog.showModal();
    if (!isFormOpen && dialog.open) dialog.close();
  }, [isFormOpen]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setIsLoggingIn(true);
    setAuthError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Could not sign in.");

      dispatch(contactApi.util.resetApiState());
      setIsAuthenticated(true);
      setPassword("");
    } catch (requestError) {
      setAuthError(requestError.message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      const response = await fetch("/api/auth/session", { method: "DELETE" });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      dispatch(contactApi.util.resetApiState());
      setIsAuthenticated(false);
      setAuthError("");
    } catch (requestError) {
      setActionError(requestError.message);
    }
  };

  const visibleContacts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    return contacts
      .filter((contact) =>
        [contact.name, contact.email, contact.company, contact.phone]
          .filter(Boolean)
          .some((value) => value.toLocaleLowerCase().includes(query)),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [contacts, search]);

  const emailCount = contacts.filter((contact) => contact.email).length;
  const phoneCount = contacts.filter((contact) => contact.phone).length;

  const openNewContact = () => {
    setEditingId(null);
    setActionError("");
    setActionMessage("");
    reset(emptyContact);
    setIsFormOpen(true);
  };

  const openEditContact = (contact) => {
    setEditingId(contact._id);
    setActionError("");
    setActionMessage("");
    reset({
      name: contact.name,
      email: contact.email || "",
      company: contact.company || "",
      phone: contact.phone || "",
    });
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setEditingId(null);
    setIsFormOpen(false);
    reset(emptyContact);
  };

  const onSubmit = async ({ name, email, company, phone }) => {
    const contact = {
      name: name.trim(),
      email: email.trim(),
      company: company.trim(),
      phone: phone.trim(),
    };
    const isEditing = Boolean(editingId);

    setActionError("");
    setActionMessage("");

    try {
      if (isEditing) {
        await updateContact({ id: editingId, contact }).unwrap();
      } else {
        await createContact(contact).unwrap();
      }

      closeForm();
      setActionMessage(
        isEditing
          ? `${contact.name} was updated and saved.`
          : `${contact.name} was added and saved.`,
      );
    } catch (requestError) {
      setActionError(
        requestError?.data?.message ||
          requestError?.error ||
          "Could not save this contact. Please try again.",
      );
      console.error("Failed to save contact:", requestError);
    }
  };

  const handleDelete = async (contact) => {
    if (!window.confirm(`Delete ${contact.name}? This cannot be undone.`)) {
      return;
    }

    setDeletingId(contact._id);
    setActionError("");
    setActionMessage("");

    try {
      await deleteContact(contact._id).unwrap();
      setActionMessage(`${contact.name} was deleted.`);
    } catch (requestError) {
      setActionError(
        requestError?.data?.message ||
          requestError?.error ||
          "Could not delete this contact. Please try again.",
      );
      console.error("Failed to delete contact:", requestError);
    } finally {
      setDeletingId(null);
    }
  };

  const loadError =
    error?.data?.message || error?.error || "Could not load saved contacts.";
  const sessionExpired = isAuthenticated && error?.status === 401;

  if (isCheckingSession) {
    return (
      <main className="auth-page" aria-live="polite">
        <p>Checking access…</p>
      </main>
    );
  }

  if (!isAuthenticated || sessionExpired) {
    return (
      <main className="auth-page">
        <section className="auth-panel" aria-labelledby="auth-title">
          <a className="brand auth-brand" href="#contacts" aria-label="Folio contacts home">
            <span className="brand-mark" aria-hidden="true">f</span>
            <span>folio</span>
          </a>
          <h1 id="auth-title">Sign in</h1>
          <p>Enter your workspace password to access your contacts.</p>
          <form className="auth-form" onSubmit={handleLogin}>
            <div className="form-field">
              <label htmlFor="workspace-password">Workspace password</label>
              <input
                autoComplete="current-password"
                aria-describedby={authError || sessionExpired ? "auth-error" : undefined}
                aria-invalid={Boolean(authError || sessionExpired)}
                id="workspace-password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </div>
            {(sessionExpired ? "Your session expired. Sign in again." : authError) && (
              <p className="form-error" id="auth-error" role="alert">
                {sessionExpired ? "Your session expired. Sign in again." : authError}
              </p>
            )}
            <button
              className="button button-primary auth-submit"
              disabled={isLoggingIn || !password}
              type="submit"
            >
              {isLoggingIn ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#contacts" aria-label="Folio contacts home">
          <span className="brand-mark" aria-hidden="true">
            f
          </span>
          <span>folio</span>
        </a>

        <div className="workspace-switcher">
          <span className="workspace-caption">Your workspace</span>
          <span className="workspace-name">
            <span className="workspace-initial" aria-hidden="true">
              P
            </span>
            Personal
          </span>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <span className="nav-caption">Manage</span>
          <a className="nav-link" href="#contacts" aria-current="page">
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              className="nav-icon"
            >
              <circle cx="7" cy="6" r="3" />
              <path d="M1.75 16a5.25 5.25 0 0 1 10.5 0M14 4.5a3 3 0 0 1 0 5.8M14.75 12a4.25 4.25 0 0 1 3.5 4" />
            </svg>
            Contacts
            <span className="nav-count">{contacts.length}</span>
          </a>
        </nav>

        <p className="sidebar-note">
          The right details make staying in touch feel easy.
        </p>
        <button className="sidebar-signout" onClick={handleLogout} type="button">
          Sign out
        </button>
      </aside>

      <main className="main-content" id="contacts">
        <header className="page-heading">
          <div>
            <h1>Contacts</h1>
            <p>Your people, ready when you need them.</p>
          </div>
          <button className="button button-primary" onClick={openNewContact}>
            <span className="button-plus" aria-hidden="true">
              +
            </span>
            Add contact
          </button>
        </header>

        <section className="summary-strip" aria-label="Contact summary">
          <div className="summary-item">
            <span>All contacts</span>
            <strong>{contacts.length}</strong>
          </div>
          <div className="summary-item">
            <span>With email</span>
            <strong>{emailCount}</strong>
          </div>
          <div className="summary-item">
            <span>With phone</span>
            <strong>{phoneCount}</strong>
          </div>
        </section>

        <section className="directory" aria-labelledby="directory-title">
          <div className="directory-heading">
            <div>
              <h2 id="directory-title">Your directory</h2>
              <p>Search by name, company, email, or phone.</p>
            </div>
          </div>

          <div className="toolbar">
            <label className="search-field">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="search-icon"
              >
                <circle cx="8.75" cy="8.75" r="5.75" />
                <path d="m13 13 4 4" />
              </svg>
              <span className="visually-hidden">Search contacts</span>
              <input
                type="search"
                placeholder="Search contacts"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <p className="result-count" aria-live="polite">
              {search
                ? `${visibleContacts.length} of ${contacts.length} contacts`
                : `${contacts.length} ${contacts.length === 1 ? "contact" : "contacts"}`}
            </p>
          </div>

          {actionMessage && (
            <p className="inline-message success-message" role="status">
              {actionMessage}
            </p>
          )}
          {actionError && (
            <p className="inline-message error-message" role="alert">
              {actionError}
            </p>
          )}
          {isError && (
            <div className="inline-message error-message load-error" role="alert">
              <span>{loadError}</span>
              <button className="text-button" onClick={() => refetch()}>
                Try again
              </button>
            </div>
          )}

          <div className="table-frame">
            {isLoading ? (
              <div className="directory-state" aria-live="polite">
                Loading your saved contacts…
              </div>
            ) : visibleContacts.length > 0 ? (
              <table className="contacts-table">
                <caption className="visually-hidden">
                  Saved contacts with their email addresses, phone numbers, and
                  actions
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Contact</th>
                    <th scope="col">Email</th>
                    <th scope="col">Phone</th>
                    <th scope="col">
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleContacts.map((contact) => (
                    <tr key={contact._id}>
                      <td className="contact-cell">
                        <div className="contact-identity">
                          <span className="contact-avatar" aria-hidden="true">
                            {getInitials(contact.name)}
                          </span>
                          <span className="contact-name-block">
                            <strong>{contact.name}</strong>
                            <span className="contact-company">
                              {contact.company || "Personal contact"}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="email-cell" data-label="Email">
                        {contact.email ? (
                          <a href={`mailto:${contact.email}`}>
                            {contact.email}
                          </a>
                        ) : (
                          <span className="missing-value">—</span>
                        )}
                      </td>
                      <td className="phone-cell" data-label="Phone">
                        {contact.phone ? (
                          <a href={`tel:${contact.phone}`}>{contact.phone}</a>
                        ) : (
                          <span className="missing-value">—</span>
                        )}
                      </td>
                      <td className="actions-cell">
                        <div className="row-actions">
                          <button
                            className="text-button"
                            type="button"
                            onClick={() => openEditContact(contact)}
                            aria-label={`Edit ${contact.name}`}
                          >
                            Edit
                          </button>
                          <button
                            className="text-button danger-text"
                            type="button"
                            disabled={deletingId === contact._id}
                            onClick={() => handleDelete(contact)}
                            aria-label={`Delete ${contact.name}`}
                          >
                            {deletingId === contact._id
                              ? "Deleting…"
                              : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : search ? (
              <div className="directory-state">
                <h3>No matching contacts</h3>
                <p>Try another name, company, email, or phone number.</p>
                <button
                  className="button button-secondary"
                  onClick={() => setSearch("")}
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="directory-state empty-state">
                <span className="empty-mark" aria-hidden="true">
                  f
                </span>
                <h3>Your directory starts here</h3>
                <p>
                  Add someone you want to keep close. Their details stay saved
                  when you come back.
                </p>
                <button
                  className="button button-primary"
                  onClick={openNewContact}
                >
                  Add your first contact
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <dialog
        className="contact-dialog"
        ref={dialogRef}
        aria-labelledby="contact-dialog-title"
        onClose={closeForm}
      >
        <form className="contact-form" onSubmit={handleSubmit(onSubmit)}>
          <div className="dialog-heading">
            <div>
              <h2 id="contact-dialog-title">
                {editingId ? "Edit contact" : "Add a contact"}
              </h2>
              <p>Keep the details you need to reach them.</p>
            </div>
            <button
              className="dialog-close"
              type="button"
              onClick={closeForm}
              aria-label="Close form"
            >
              ×
            </button>
          </div>

          <div className="form-field">
            <label htmlFor="contact-name">Full name</label>
            <input
              id="contact-name"
              autoFocus
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "contact-name-error" : undefined}
              {...register("name")}
            />
            {errors.name && (
              <span className="form-error" id="contact-name-error">
                {errors.name.message}
              </span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="contact-email">Email address</label>
            <input
              id="contact-email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email ? "contact-email-error" : undefined
              }
              {...register("email")}
            />
            {errors.email && (
              <span className="form-error" id="contact-email-error">
                {errors.email.message}
              </span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="contact-company">Company</label>
            <input
              id="contact-company"
              autoComplete="organization"
              aria-invalid={Boolean(errors.company)}
              aria-describedby={
                errors.company ? "contact-company-error" : undefined
              }
              {...register("company")}
            />
            {errors.company && (
              <span className="form-error" id="contact-company-error">
                {errors.company.message}
              </span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="contact-phone">Phone number</label>
            <input
              id="contact-phone"
              type="tel"
              autoComplete="tel"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={
                errors.phone ? "contact-phone-error" : undefined
              }
              {...register("phone")}
            />
            {errors.phone && (
              <span className="form-error" id="contact-phone-error">
                {errors.phone.message}
              </span>
            )}
          </div>

          {actionError && (
            <p className="form-error form-request-error" role="alert">
              {actionError}
            </p>
          )}

          <div className="dialog-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={closeForm}
            >
              Cancel
            </button>
            <button
              className="button button-primary"
              type="submit"
              disabled={creating || updating}
            >
              {creating || updating
                ? "Saving…"
                : editingId
                  ? "Save changes"
                  : "Save contact"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export default App;
