import { ObjectId } from "mongodb"
import clientPromise from "../mongodb.js"

export class Ticket {
  static async getCollection() {
    const client = await clientPromise
    return client.db("verified_leads").collection("tickets")
  }

  static async create(ticketData) {
    const collection = await this.getCollection()
    const ticket = {
      ...ticketData,
      _id: new ObjectId(),
      clientId: new ObjectId(ticketData.clientId),
      assignedToId: ticketData.assignedToId ? new ObjectId(ticketData.assignedToId) : null,
      status: ticketData.status || "PENDING",
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    await collection.insertOne(ticket)
    return ticket
  }

  static async findById(id) {
    const collection = await this.getCollection()
    return await collection.findOne({ _id: new ObjectId(id) })
  }

  static async findByClientId(clientId) {
    const collection = await this.getCollection()
    return await collection.find({ clientId: new ObjectId(clientId) }).toArray()
  }

  static async findAll(filter = {}) {
    const collection = await this.getCollection()
    return await collection.find(filter).sort({ createdAt: -1 }).toArray()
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
