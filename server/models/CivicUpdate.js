import mongoose from 'mongoose'

const civicUpdateSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      default: 'Announcement',
    },
    body: {
      type: String,
      required: true,
      trim: true,
    },
    image: {
      type: String,
      required: true,
      trim: true,
    },
    link: {
      type: String,
      trim: true,
      default: '',
    },
    linkText: {
      type: String,
      trim: true,
      default: 'Read more',
    },
    tag: {
      type: String,
      trim: true,
      default: 'Update',
    },
    order: {
      type: Number,
      default: 0,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
)

civicUpdateSchema.index({ isDeleted: 1, isActive: 1, order: 1, createdAt: -1 })

export default mongoose.model('CivicUpdate', civicUpdateSchema)
