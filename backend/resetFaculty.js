const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const User = require("./models/User");

async function resetPassword() {
  const mongoUri = process.env.MONGO_URI;
  const facultyEmail = (process.env.FACULTY_EMAIL || "").toLowerCase().trim();
  const newPassword = process.env.FACULTY_NEW_PASSWORD;

  if (!mongoUri || !facultyEmail || !newPassword) {
    console.error("Missing required environment variables: MONGO_URI, FACULTY_EMAIL, FACULTY_NEW_PASSWORD");
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri);

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const user = await User.findOneAndUpdate(
      { email: facultyEmail },
      {
        $set: {
          password: hashedPassword,
          role: "faculty",
        },
      },
      { new: true }
    );

    if (!user) {
      console.log("Faculty user not found");
    } else {
      console.log("Faculty password reset successfully for:", facultyEmail);
    }

    await mongoose.disconnect();
  } catch (error) {
    console.error("Error:", error.message);
    process.exit(1);
  }
}

resetPassword();