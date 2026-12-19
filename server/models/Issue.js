import mongoose from 'mongoose'

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      default: '',
      maxlength: 10000,
    },
    status: {
      type: String,
      enum: ['open', 'in-progress', 'resolved', 'closed'],
      default: 'open',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true },
)

issueSchema.index({ title: 'text', description: 'text' })
issueSchema.index({ status: 1, createdAt: -1 })
issueSchema.index({ priority: 1, createdAt: -1 })
issueSchema.index({ assignee: 1, createdAt: -1 })
issueSchema.index({ createdAt: -1, _id: -1 })
issueSchema.index({ updatedAt: -1, _id: -1 })

const Issue = mongoose.models.Issue || mongoose.model('Issue', issueSchema)

export default Issue
