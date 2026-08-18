import { Kafka } from 'kafkajs';

const kafka = new Kafka({
    clientId: 'yt-video-analytics-backend',
    brokers: [(process.env.KAFKA_BROKERS || 'localhost:9092')],
    retry: {
        initialRetryTime: 100,
        retries: 5
    }
});

export const producer = kafka.producer();
export const consumer = kafka.consumer({ groupId: 'ai-processing-group' });

export const initKafkaProducer = async () => {
    try {
        await producer.connect();
        console.log('Kafka Producer connected.');
    } catch (error) {
        console.error('Failed to connect Kafka Producer', error);
    }
};

export const enqueueVideoJob = async (jobPayload) => {
    await producer.send({
        topic: 'video-analysis',
        messages: [{ value: JSON.stringify(jobPayload) }],
    });
};
