import RoomCard from "../components/RoomCard";
import rooms from "../mock-data/rooms.json";

function Rooms() {
  return (
    <section>
      <h1>Our Rooms</h1>
      <p className="page-intro">
        Choose your conundrum. Every session is sixty minutes, and each room is
        built for 2-6 players.
      </p>
      {rooms.length > 0 && (
        <div className="room-grid">
          {rooms.map((room) => (
            <RoomCard key={room.id} room={room} />
          ))}
        </div>
      )}
    </section>
  );
}

export default Rooms;
