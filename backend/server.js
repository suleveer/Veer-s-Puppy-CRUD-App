import express from 'express';
import cors from 'cors';
import { Sequelize, DataTypes } from 'sequelize';
import dotenv from 'dotenv';


dotenv.config();


const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',               // for Render.com PostgreSQL
  logging: false,
 dialectOptions: {
     ssl: { require: true, rejectUnauthorized: false }  // for Render.com PostgreSQL
 }
});

const app = express();
app.use(cors());
app.use(express.json());

const Puppy = sequelize.define('puppies', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(100), allowNull: false },
  breed: { type: DataTypes.STRING(100), allowNull: true },
  weight_lbs: { type: DataTypes.DECIMAL(5,2), allowNull: true },
  arrival_date: { type: DataTypes.DATE, allowNull: true, defaultValue: Sequelize.NOW },
  vaccinated: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }
}, { tableName: 'puppies', timestamps: false, underscored: true });

app.use((req, res, next) => {
    console.log(`${req.method} request made at ${req.url} -- Body: ${JSON.stringify(req.body)}`);
    next();
})

app.get('/api/puppies', async (req, res) => {
  try {
    const puppies = await sequelize.query("SELECT * FROM puppies", {
      type: Sequelize.QueryTypes.SELECT
    });
    res.json(puppies);
  } catch (error) {
    console.error('Error fetching puppies:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.get('/api/puppies/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [puppy] = await sequelize.query("SELECT * FROM puppies WHERE id = :id", {
      replacements: { id },
      type: Sequelize.QueryTypes.SELECT
    });

    if (!puppy) {
      return res.status(404).json({ error: 'Puppy not found' });
    }

    res.json(puppy);
  } catch (error) {
    console.error('Error fetching puppy:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.delete('/api/puppies/:id', async (req, res) => {
  const { id } = req.params;
    try {
    await sequelize.query("DELETE FROM puppies WHERE id = :id", {
      replacements: { id },
      type: Sequelize.QueryTypes.DELETE
    });
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting puppy:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.put('/api/puppies/:id', async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  try {
    // Get current record first
    const [existing] = await sequelize.query(
      'SELECT * FROM puppies WHERE id = :id',
      {
        replacements: { id },
        type: Sequelize.QueryTypes.SELECT
      }
    );

    if (!existing) {
      return res.status(404).json({ error: 'Puppy not found' });
    }

    // Merge existing values with provided ones
    const updated = {
      name: updates.name ?? existing.name,
      breed: updates.breed ?? existing.breed,
      weight_lbs: updates.weight_lbs ?? existing.weight_lbs,
      arrival_date: updates.arrival_date ?? existing.arrival_date,
      vaccinated: updates.vaccinated ?? existing.vaccinated
    };

    // Run the update
    await sequelize.query(
      `UPDATE puppies
       SET name = :name,
           breed = :breed,
           weight_lbs = :weight_lbs,
           arrival_date = :arrival_date,
           vaccinated = :vaccinated
       WHERE id = :id`,
      {
        replacements: { id, ...updated },
        type: Sequelize.QueryTypes.UPDATE
      }
    );

    res.status(204).send();
  } catch (error) {
    console.error('Error updating puppy:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.post('/api/puppies', async (req, res) => {
  // helpers
  const toBool = (v) => {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v === 1;
    if (typeof v === 'string') {
      const s = v.trim().toLowerCase();
      if (['true', '1', 'yes', 'y', 't'].includes(s)) return true;
      if (['false', '0', 'no', 'n', 'f'].includes(s)) return false;
    }
    return false; // only used if caller explicitly sends a weird value
  };

  const toDecimalString = (v) => {
    if (v === undefined || v === null || v === '') return null; // allow NULL
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return n.toFixed(2); // DECIMAL(5,2) as string to be safe
  };

  const toDateOrUndefined = (v) => {
    // undefined => lets Sequelize use default NOW
    // invalid or empty => undefined
    if (!v) return undefined;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? undefined : d;
  };

  try {
    const b = req.body ?? {};

    // Strings
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    const breed = typeof b.breed === 'string' ? b.breed.trim() : null;

    if (!name) {
      return res.status(400).json({ error: 'name is required' });
    }

    // Numbers/Decimals
    const weight_lbs = toDecimalString(b.weight_lbs); // null if missing/invalid

    // Dates
    const arrival_date = toDateOrUndefined(b.arrival_date); // undefined -> default NOW

    // Booleans
    const vaccinated =
      b.vaccinated === undefined ? undefined : toBool(b.vaccinated); // undefined -> default false

    // Use the Sequelize model so types & defaults are enforced
    const created = await Puppy.create({
      name,               // STRING(100), required
      breed,              // STRING(100) or null
      weight_lbs,         // DECIMAL(5,2) as string or null
      arrival_date,       // Date object or undefined (default NOW)
      vaccinated          // boolean or undefined (default false)
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating puppy:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
