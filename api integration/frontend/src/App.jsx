import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";

import {
  useCreateContactMutation,
  useDeleteContactMutation,
  useGetContactsQuery,
  useUpdateContactMutation,
} from "./services/contactApi";

const schema = yup.object({
  name: yup
    .string()
    .trim()
    .required("Name is required")
    .min(2, "Minimum 2 characters"),
  email: yup.string().trim().email("Invalid email").optional(),
});

function App() {
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const {
    data: contacts = [],
    isLoading,
    isError,
    error,
  } = useGetContactsQuery();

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
    defaultValues: { name: "", email: "" },
  });

  const onSubmit = async ({ name, email }) => {
    const contact = {
      name: name.trim(),
      email: email.trim(),
    };

    try {
      if (editingId) {
        await updateContact({ id: editingId, contact }).unwrap();
        setEditingId(null);
      } else {
        await createContact(contact).unwrap();
      }

      reset({ name: "", email: "" });
    } catch (error) {
      console.error("Failed to save contact:", error);
    }
  };

  const handleEdit = ({ _id, name, email }) => {
    setEditingId(_id);
    reset({ name, email: email || "" });
  };

  const handleCancel = () => {
    setEditingId(null);
    reset();
  };

  const handleDelete = async (id) => {
    setDeletingId(id);

    try {
      await deleteContact(id).unwrap();
    } catch (err) {
      console.error("Failed to delete contact:", err);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="container">
      <section className="card">
        <h1>Contacts</h1>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="form-field">
            <input placeholder="Name" {...register("name")} />
            {errors.name && (
              <span className="form-error">{errors.name.message}</span>
            )}
          </div>

          <div className="form-field">
            <input type="email" placeholder="Email" {...register("email")} />
            {errors.email && (
              <span className="form-error">{errors.email.message}</span>
            )}
          </div>

          <button type="submit" disabled={creating || updating}>
            {creating
              ? "Adding..."
              : updating
                ? "Updating..."
                : editingId
                  ? "Save Changes"
                  : "Add Contact"}
          </button>
        </form>

        {editingId && (
          <button type="button" onClick={handleCancel}>
            Cancel
          </button>
        )}

        {isLoading && <p>Loading contacts...</p>}

        {isError && (
          <p className="error">
            {error?.data?.message || "Could not load contacts"}
          </p>
        )}

        <ul>
          {contacts.map(({ _id, name, email }) => (
            <li key={_id}>
              <div>
                <strong>{name}</strong>
                {email && <span>{email}</span>}
              </div>

              <div className="actions">
                <button
                  type="button"
                  onClick={() => handleEdit({ _id, name, email })}
                >
                  Edit
                </button>

                <button
                  type="button"
                  className="delete"
                  disabled={deletingId === _id}
                  onClick={() => handleDelete(_id)}
                >
                  {deletingId === _id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default App;
