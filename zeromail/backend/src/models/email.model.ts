/**
 * Email Model
 * Sequelize model for emails table
 */

import {
  DataTypes,
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
} from "sequelize";
import sequelize from "../config/database";
import User from "./user.model";

interface EmailAttributes {
  id: string;
  userId: string;
  folder: string;
  isRead: boolean;
  isStarred: boolean;
  fromAddress: string | null;
  toAddresses: string | null;
  ccAddresses: string | null;
  bccAddresses: string | null;
  subject: string | null;
  sentAt: Date | null;
  encryptionVersion: string;
  encryptedSubject: string | null;
  encryptedBody: string | null;
  encryptedHeaders: string | null;
  encryptedAttachments: Record<string, unknown> | null;
  encryptionKeyId: string | null;
  iv: string | null;
  authTag: string | null;
  createdAt: Date;
  updatedAt: Date;
}

class Email extends Model<
  InferAttributes<Email>,
  InferCreationAttributes<Email>
> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare folder: CreationOptional<string>;
  declare isRead: CreationOptional<boolean>;
  declare isStarred: CreationOptional<boolean>;
  declare fromAddress: CreationOptional<string | null>;
  declare toAddresses: CreationOptional<string | null>;
  declare ccAddresses: CreationOptional<string | null>;
  declare bccAddresses: CreationOptional<string | null>;
  declare subject: CreationOptional<string | null>;
  declare sentAt: CreationOptional<Date | null>;
  declare encryptionVersion: CreationOptional<string>;
  declare encryptedSubject: CreationOptional<string | null>;
  declare encryptedBody: CreationOptional<string | null>;
  declare encryptedHeaders: CreationOptional<string | null>;
  declare encryptedAttachments: CreationOptional<Record<string, unknown> | null>;
  declare encryptionKeyId: CreationOptional<string | null>;
  declare iv: CreationOptional<string | null>;
  declare authTag: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Email.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: User,
        key: "id",
      },
      field: "user_id",
      onDelete: "CASCADE",
    },
    folder: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "inbox",
      validate: {
        isIn: [["inbox", "sent", "drafts", "trash", "spam", "archive"]],
      },
    },
    isRead: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "is_read",
    },
    isStarred: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "is_starred",
    },
    fromAddress: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "from_address",
    },
    toAddresses: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "to_addresses",
    },
    ccAddresses: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "cc_addresses",
    },
    bccAddresses: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "bcc_addresses",
    },
    subject: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    sentAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "sent_at",
    },
    encryptionVersion: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "v1",
      field: "encryption_version",
    },
    encryptedSubject: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "encrypted_subject",
    },
    encryptedBody: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "encrypted_body",
    },
    encryptedHeaders: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "encrypted_headers",
    },
    encryptedAttachments: {
      type: DataTypes.JSONB,
      allowNull: true,
      field: "encrypted_attachments",
    },
    encryptionKeyId: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "encryption_key_id",
    },
    iv: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    authTag: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "auth_tag",
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: "created_at",
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: "updated_at",
    },
  },
  {
    sequelize,
    modelName: "Email",
    tableName: "emails",
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ["user_id"] },
      { fields: ["user_id", "folder"] },
      { fields: ["user_id", "folder", "sent_at"] },
      { fields: ["user_id", "is_read"] },
    ],
  }
);

// Define associations
Email.belongsTo(User, { foreignKey: "userId", as: "user" });

export default Email;
