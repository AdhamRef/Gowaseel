import { ObjectId } from "mongodb"
import clientPromise from "../mongodb.js"

export class User {
  static async getCollection() {
    const client = await clientPromise
    return client.db("verified_leads").collection("users")
  }

  static async create(userData) {
    const collection = await this.getCollection()
    const user = {
      ...userData,
      _id: new ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
      role: userData.role || "CLIENT",
    }
    await collection.insertOne(user)
    return user
  }

  static async findById(id) {
    const collection = await this.getCollection()
    return await collection.findOne({ _id: new ObjectId(id) })
  }

  static async findByEmail(email) {
    const collection = await this.getCollection()
    return await collection.findOne({ email })
  }

  static async update(id, updateData) {
    const collection = await this.getCollection()
    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          ...updateData,
          updatedAt: new Date(),
        },
      },
    )
    return result
  }

  static async delete(id) {
    const collection = await this.getCollection()
    return await collection.deleteOne({ _id: new ObjectId(id) })
  }
}
