const contactFields = (body) => {
  const { name, email, company, phone } = body ?? {};
  return { name, email, company, phone };
};

const sendError = (res, error, action) => {
  if (error.code === "MONGODB_URI_MISSING") {
    return res.status(503).json({ success: false, message: error.message });
  }
  if (error.code === "AUTH_CONFIG_MISSING") {
    return res.status(503).json({ success: false, message: error.message });
  }

  const isBadRequest = ["ValidationError", "CastError"].includes(error.name);
  if (!isBadRequest) {
    console.error(`Failed to ${action} contact:`, { name: error.name, code: error.code });
  }

  return res.status(isBadRequest ? 400 : 500).json({
    success: false,
    message: isBadRequest ? error.message : `Failed to ${action} contact`,
  });
};

export function createContactHandlers({ Contact, connectDB, isAuthenticated }) {
  const collection = async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!["GET", "POST"].includes(req.method)) {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ success: false, message: "Method not allowed" });
    }

    try {
      if (!isAuthenticated(req)) {
        return res.status(401).json({ success: false, message: "Sign in to manage contacts." });
      }
      await connectDB();

      if (req.method === "GET") {
        return res.status(200).json({ success: true, data: await Contact.find() });
      }

      const contact = await Contact.create(contactFields(req.body));
      return res.status(201).json({
        success: true,
        message: "Contact created successfully",
        data: contact,
      });
    } catch (error) {
      return sendError(res, error, req.method === "GET" ? "load" : "create");
    }
  };

  const byId = async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!["GET", "PUT", "DELETE"].includes(req.method)) {
      res.setHeader("Allow", "GET, PUT, DELETE");
      return res.status(405).json({ success: false, message: "Method not allowed" });
    }

    try {
      if (!isAuthenticated(req)) {
        return res.status(401).json({ success: false, message: "Sign in to manage contacts." });
      }
      await connectDB();
      const { id } = req.query;

      if (req.method === "GET") {
        const contact = await Contact.findById(id);
        if (!contact) {
          return res.status(404).json({ success: false, message: "Contact not found" });
        }
        return res.status(200).json({ success: true, data: contact });
      }

      if (req.method === "PUT") {
        const contact = await Contact.findByIdAndUpdate(
          id,
          contactFields(req.body),
          { new: true, runValidators: true },
        );
        if (!contact) {
          return res.status(404).json({ success: false, message: "Contact not found" });
        }
        return res.status(200).json({
          success: true,
          message: "Contact updated successfully",
          data: contact,
        });
      }

      const contact = await Contact.findByIdAndDelete(id);
      if (!contact) {
        return res.status(404).json({ success: false, message: "Contact not found" });
      }
      return res.status(200).json({
        success: true,
        message: "Contact deleted successfully",
      });
    } catch (error) {
      const action = req.method === "GET" ? "load" : req.method === "PUT" ? "update" : "delete";
      return sendError(res, error, action);
    }
  };

  return { collection, byId };
}
