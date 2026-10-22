import { ObjectId } from "mongodb"
import clientPromise from "../mongodb.js"

export class Payment {
  static async getCollection() {
    const client = await clientPromise
    return client.db("verified_leads").collection("payments")
  }

  static async create(paymentData) {
    const collection = await this.getCollection()
    const payment = {
      ...paymentData,
      _id: new ObjectId(),
      ticketId: new ObjectId(paymentData.ticketId),
      status: paymentData.status || "PENDING",
      createdAt: new Date(),
    }
    await collection.insertOne(payment)
    return payment
  }

  static async findByTicketId(ticketId) {
    const collection = await this.getCollection()
    return await collection.find({ ticketId: new ObjectId(ticketId) }).toArray()
  }

  static async update(id, updateData) {
    const collection = await this.getCollection()
    return await collection.updateOne({ _id: new ObjectId(id) }, { $set: updateData })
  }
}
