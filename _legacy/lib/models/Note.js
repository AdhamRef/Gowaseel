import { ObjectId } from "mongodb"
import clientPromise from "../mongodb.js"

export class Note {
  static async getCollection() {
    const client = await clientPromise
    return client.db("verified_leads").collection("notes")
  }

  static async create(noteData) {
    const collection = await this.getCollection()
    const note = {
      ...noteData,
      _id: new ObjectId(),
      ticketId: new ObjectId(noteData.ticketId),
      userId: new ObjectId(noteData.userId),
      createdAt: new Date(),
    }
    await collection.insertOne(note)
    return note
  }

  static async findByTicketId(ticketId) {
    const collection = await this.getCollection()
    return await collection
      .find({ ticketId: new ObjectId(ticketId) })
      .sort({ createdAt: 1 })
      .toArray()
  }

  static async delete(id) {
    const collection = await this.getCollection()
    return await collection.deleteOne({ _id: new ObjectId(id) })
  }
}
