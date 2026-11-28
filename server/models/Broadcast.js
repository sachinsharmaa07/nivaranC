import mongoose from 'mongoose'

const broadcastSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ['superadmin_to_cities', 'admin_to_staff'],
      required: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    municipalities: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Municipality',
      },
    ],
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
    },
    recipientCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
)

export default mongoose.model('Broadcast', broadcastSchema)
