import Contact from "../models/contact.model.js";

const sendError = (res, error, action) => {
    const isBadRequest = ["ValidationError", "CastError"].includes(error.name);

    if (!isBadRequest) {
        console.error(`Failed to ${action} contact:`, error);
    }

    res.status(isBadRequest ? 400 : 500).json({
        success: false,
        message: isBadRequest ? error.message : `Failed to ${action} contact`
    });
};

// CREATE CONTACT
export const createContact = async (req, res) => {
    try {
        const { name, email, company, phone } = req.body ?? {};

        const contact = await Contact.create({
            name,
            email,
            company,
            phone
        });

        res.status(201).json({
            success: true,
            message: "Contact created successfully",
            data: contact
        });

    } catch (error) {
        sendError(res, error, "create");
    }
};

// GET ALL CONTACTS
export const getContacts = async (req, res) => {
    try {
        const contacts = await Contact.find();

        res.status(200).json({
            success: true,
            data: contacts
        });

    } catch (error) {
        sendError(res, error, "load");
    }
};

// GET SINGLE CONTACT
export const getContactById = async (req, res) => {
    try {
        const contact = await Contact.findById(req.params.id);

        if (!contact) {
            return res.status(404).json({
                success: false,
                message: "Contact not found"
            });
        }

        res.status(200).json({
            success: true,
            data: contact
        });

    } catch (error) {
        sendError(res, error, "load");
    }
};

// UPDATE CONTACT
export const updateContact = async (req, res) => {
    try {
        const { name, email, company, phone } = req.body ?? {};
        const contact = await Contact.findByIdAndUpdate(
            req.params.id,
            { name, email, company, phone },
            { new: true, runValidators: true }
        );

        if (!contact) {
            return res.status(404).json({
                success: false,
                message: "Contact not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Contact updated successfully",
            data: contact
        });

    } catch (error) {
        sendError(res, error, "update");
    }
};

// DELETE CONTACT
export const deleteContact = async (req, res) => {
    try {
        const contact = await Contact.findByIdAndDelete(req.params.id);

        if (!contact) {
            return res.status(404).json({
                success: false,
                message: "Contact not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Contact deleted successfully"
        });

    } catch (error) {
        sendError(res, error, "delete");
    }
};