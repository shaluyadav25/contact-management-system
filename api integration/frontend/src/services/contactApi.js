import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export const contactApi = createApi({
  reducerPath: "contactApi",

  baseQuery: fetchBaseQuery({
    baseUrl: import.meta.env.VITE_API_BASE_URL || "/api",
  }),

  tagTypes: ["Contact"],

  endpoints: (builder) => ({
    // GET /contacts
    getContacts: builder.query({
      query: () => "/contacts",
      transformResponse: (response) => response.data,
      providesTags: ["Contact"],
    }),

    // POST /contacts
    createContact: builder.mutation({
      query: (contact) => ({
        url: "/contacts",
        method: "POST",
        body: contact,
      }),
      invalidatesTags: ["Contact"],
    }),

    // PUT /contacts/:id
    updateContact: builder.mutation({
      query: ({ id, contact }) => ({
        url: `/contacts/${id}`,
        method: "PUT",
        body: contact,
      }),
      invalidatesTags: ["Contact"],
    }),

    // DELETE /contacts/:id
    deleteContact: builder.mutation({
      query: (id) => ({
        url: `/contacts/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Contact"],
    }),
  }),
});

export const {
  useGetContactsQuery,
  useCreateContactMutation,
  useUpdateContactMutation,
  useDeleteContactMutation,
} = contactApi;
