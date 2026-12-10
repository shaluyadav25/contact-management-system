import mongoose from "mongoose";

const contactSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 80,
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 254,
  },
  company: {
    type: String,
    trim: true,
    maxlength: 100,
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 32,
  },
});

const Contact = mongoose.model("contact", contactSchema);

export default Contact;