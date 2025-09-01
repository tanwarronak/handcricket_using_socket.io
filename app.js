import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { configDotenv } from "dotenv";
import cors from "cors";

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

configDotenv();
app.use(cors({ origin: "*" }));

let waitinglist = [];
let rooms = {};


io.on("connection", (socket) => {
  socket.on("findMatch", (playerID) => {
    const id = waitinglist.find((number) => number == playerID);
    if (!id) {
      waitinglist.push(socket.id);
      setMatch();
    }
  });

  socket.on("startmatch", (data) => {
    startMatch(data);
  });
});

// setMatch
function setMatch() {
  while (waitinglist.length >= 2) {
    const player1 = waitinglist.shift();
    const player2 = waitinglist.shift();
    const roomid = `room_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 5)}`;
    io.sockets.sockets.get(player1)?.join(roomid);
    io.sockets.sockets.get(player2)?.join(roomid);
    rooms[roomid] = {
      players: [player1, player2],
      initialTurn: player1,
      finalTurn:player2,
      hit: [],
      score: [],
      target:0,
      leftball:7,
      turn:undefined,
    };
    io.to(roomid).emit("matchFound", {
       turn:rooms[roomid].initialTurn,
      player1,
      player2,
      roomid,
    });
  }
}

// start Match
function startMatch(data) {
  if (
    rooms[data.roomId]?.hit?.length == 0 ||
    rooms[data.roomId].hit[0].userId != data.userId
  ) {
    let room = rooms[data.roomId].hit.push({
      userId: data.userId,
      runs: data.runs,
    });
  }

  if (rooms[data.roomId].hit.length == 2) {
    gameLogic(rooms[data.roomId], data.roomId);
    rooms[data.roomId].hit.shift();
    rooms[data.roomId].hit.shift();
  } else {
    io.in(data.roomID).emit("glathua", {
      message: "something went wrong,we are trying to connect",
    });
  }
}

function gameLogic(gameInfo, roomid) {
  if (gameInfo.hit[0].runs != gameInfo.hit[1].runs) {
    // this line will check the length of score object and will check is there any exiting user if not than ->
   
    rooms[roomid].turn  = gameInfo.initialTurn?gameInfo.initialTurn:gameInfo.finalTurn
    if (rooms[roomid].leftball > 1) {
      if (gameInfo.score.find((val) => val.userId ==  rooms[roomid].turn)) {
        rooms[roomid].score.find(
          (val) => val.userId ==  rooms[roomid].turn
        ).total += gameInfo.hit.find(        
          (val) => val.userId ==  rooms[roomid].turn
        ).runs;
        io.in(roomid).emit('runs',{
          hit:rooms[roomid].hit,
          score:rooms[roomid].score,
          balllefts:rooms[roomid].leftball-1,
          turn:rooms[roomid].turn
          
        })
      };
      if (
        gameInfo.score.length == 0 ||
        gameInfo.score.find((val) => val.userId !=  rooms[roomid].turn)
      ) {
        // we'll push the userid and total
        let score = rooms[roomid].score.push({
          userId:  rooms[roomid].turn,
          total: gameInfo.hit?.find((val) => val.userId ==  rooms[roomid].turn)
            .runs,
        });
        io.in(roomid).emit('runs',{
          hit:rooms[roomid].hit,
          score:rooms[roomid].score,
          balllefts:rooms[roomid].leftball-1,
          turn:rooms[roomid].turn
          
        });
      }
      rooms[roomid].leftball -= 1; 
    }
     if (rooms[roomid].leftball == 1){
      let user = rooms[roomid].score.find((val) => val.userId ==  rooms[roomid].turn);
       if(rooms[roomid].target==0) rooms[roomid].target += user.total+1;
       io.in(roomid).emit('target',rooms[roomid].target);
     if( rooms[roomid].target>0&&gameInfo.initialTurn==undefined){
            if(rooms[roomid].score.find(val=>val.userId== rooms[roomid].turn).total>rooms[roomid].target){
                io.in(roomid).emit('winner',rooms[roomid].finalTurn);
                   io.in(roomid).socketsLeave(roomid);
            }
            if(rooms[roomid].score.find(val=>val.userId== rooms[roomid].turn).total==rooms[roomid].target){
                io.in(roomid).emit('draw',{
                  message:"match draw"
                })
                   io.in(roomid).socketsLeave(roomid);
            }
        }                    
      rooms[roomid].initialTurn = undefined;
      rooms[roomid].leftball = 7;
    }
  }    
  else if (gameInfo.hit[0].runs == gameInfo.hit[1].runs) {
    let user = rooms[roomid].score.find((val) => val.userId ==  rooms[roomid].turn);
    if(rooms[roomid].target==0) rooms[roomid].target += user.total+1;
     io.in(roomid).emit('target',rooms[roomid].target);
    if( rooms[roomid].target>0&&gameInfo.initialTurn==undefined){
            if(rooms[roomid].score.find(val=>val.userId== rooms[roomid].turn).total<rooms[roomid].target){
                io.in(roomid).emit('loser',rooms[roomid].finalTurn);
                   io.in(roomid).socketsLeave(roomid);
            }
            if(rooms[roomid].score.find(val=>val.userId== rooms[roomid].turn).total==rooms[roomid].target){
                io.in(roomid).emit('draw',{
                  message:"match draw"
                })
                   io.in(roomid).socketsLeave(roomid);  
            }
        }   
        rooms[roomid].initialTurn = undefined; 
        rooms[roomid].leftball = 7;
  }
      if( rooms[roomid].target>0&&gameInfo.initialTurn==undefined){
            if(rooms[roomid].score.find(val=>val.userId== rooms[roomid].turn).total> rooms[roomid].target){
                io.in(roomid).emit('winner',rooms[roomid].turn);
                 io.in(roomid).socketsLeave(roomid);
            }
           
        }
      }
    
httpServer.listen(process.env.PORT);



